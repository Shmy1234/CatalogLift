import Login from "../login/form";
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ copy?: string; slow?: string }>;
}) {
  return (
    <Login
      params={Promise.resolve({ mode: "sign-up" })}
      searchParams={searchParams}
    />
  );
}
