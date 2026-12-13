import Image from "next/image";
export function Brand({ app = false }: { app?: boolean }) {
  return (
    <a className="brand" href={app ? "/app" : "/"}>
      <Image width={34} height={34} src="/brand/mark.svg" alt="" />
      CatalogLift
    </a>
  );
}
