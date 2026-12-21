import duckdb
from prepare import load_pools
from rank import app

from cataloglift.retrieval import Mode


def test_locale_split_version_and_product_join() -> None:
    db = duckdb.connect()
    db.execute("""
        create table examples(query_id int,query varchar,split varchar,product_locale varchar,
            small_version int,product_id varchar,esci_label varchar);
        insert into examples values
            (1,'water','train','us',1,'a','I'),
            (2,'cup','test','us',1,'a','E'),
            (2,'cup','test','us',1,'b','I'),
            (3,'book','test','us',0,'a','I'),
            (4,'taza','test','es',1,'a','I');
        create table products(product_locale varchar,product_id varchar,product_title varchar);
        insert into products values ('us','a','cup'),('us','b','mug'),('es','a','taza');
    """)
    pools, labels = load_pools(db, 1)
    if pools != (("cup", {"a": "cup", "b": "mug"}),) or labels != ({"a": "E", "b": "I"},):
        raise AssertionError("Unexpected filtered pool or judgments")
    if app(("mug", pools[0][1]), Mode.LEXICAL) != ["b", "a"]:
        raise AssertionError("Missing unscored candidate")
