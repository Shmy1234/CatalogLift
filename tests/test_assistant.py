import json

import pytest
from hypothesis import given
from hypothesis import strategies as st

from cataloglift.assistant import (
    REFUSAL,
    Assistant,
    RecordingModel,
    ReplayModel,
    ScriptedModel,
    prompt_key,
)
from cataloglift.domain import Filters, MissingRecordingError
from cataloglift.retrieval import HashingEmbedder, HybridIndex
from tests.support import sample_items


def build(model: ReplayModel | ScriptedModel | RecordingModel) -> Assistant:
    return Assistant(HybridIndex(sample_items(), HashingEmbedder()), model)


def test_answer_cites_retrieved_items() -> None:
    answer = build(ScriptedModel()).ask("espresso cups", Filters())
    assert not answer.refused
    assert "5" in answer.cited_ids


def test_refuses_when_retrieval_is_empty() -> None:
    answer = build(ScriptedModel()).ask("zzzzqqqq", Filters())
    assert answer.refused
    assert answer.text == REFUSAL
    assert answer.cited_ids == ()


def test_refuses_when_model_cites_unretrieved_id() -> None:
    forged = json.dumps({"answer": "Buy it", "cited_ids": ["999"]})
    recordings: dict[str, str] = {}
    recorder = RecordingModel(ScriptedModel(), recordings)
    build(recorder).ask("espresso cups", Filters())
    forged_recordings = dict.fromkeys(recordings, forged)
    answer = build(ReplayModel(forged_recordings)).ask("espresso cups", Filters())
    assert answer.refused


def test_refuses_on_malformed_or_uncited_output() -> None:
    recordings: dict[str, str] = {}
    build(RecordingModel(ScriptedModel(), recordings)).ask("espresso cups", Filters())
    for bad in ("not json", json.dumps({"answer": "x", "cited_ids": []}), "[]"):
        answer = build(ReplayModel(dict.fromkeys(recordings, bad))).ask("espresso cups", Filters())
        assert answer.refused


def test_replay_round_trip_matches_recording() -> None:
    recordings: dict[str, str] = {}
    recorded = build(RecordingModel(ScriptedModel(), recordings)).ask("wool socks", Filters())
    replayed = build(ReplayModel(recordings)).ask("wool socks", Filters())
    assert recorded == replayed


def test_missing_recording_is_an_error() -> None:
    with pytest.raises(MissingRecordingError):
        build(ReplayModel({})).ask("espresso cups", Filters())


def test_prompt_key_is_stable() -> None:
    assert prompt_key("abc") == prompt_key("abc")
    assert prompt_key("abc") != prompt_key("abd")


@given(st.text(max_size=40), st.floats(min_value=0, max_value=40, allow_nan=False))
def test_every_answer_cites_or_refuses(question: str, max_price: float) -> None:
    filters = Filters(max_price=max_price)
    answer = build(ScriptedModel()).ask(question, filters)
    ids = {item.id for item in sample_items() if filters.allows(item)}
    if answer.refused:
        assert answer.cited_ids == ()
    else:
        assert answer.cited_ids
        assert set(answer.cited_ids) <= ids


def test_filters_remove_all_evidence_without_calling_model() -> None:
    answer = build(ReplayModel({})).ask("espresso cups", Filters(max_price=0))
    assert answer.refused
    assert answer.text == REFUSAL
    assert answer.cited_ids == ()


@pytest.mark.parametrize("text", ["", "   ", "\n"])
def test_blank_completion_abstains_even_with_an_eligible_citation(text: str) -> None:
    recordings: dict[str, str] = {}
    build(RecordingModel(ScriptedModel(), recordings)).ask("espresso cups", Filters())
    raw = json.dumps({"answer": text, "cited_ids": ["5"]})
    answer = build(ReplayModel(dict.fromkeys(recordings, raw))).ask("espresso cups", Filters())
    assert answer.refused
    assert answer.cited_ids == ()
