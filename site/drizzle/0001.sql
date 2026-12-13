create table if not exists users (id text primary key,name text not null,email text unique not null,"emailVerified" boolean not null,image text,"createdAt" timestamptz default now(),"updatedAt" timestamptz default now());
create table if not exists sessions (id text primary key,"userId" text references users on delete cascade,"expiresAt" timestamptz not null,token text unique not null,"ipAddress" text,"userAgent" text,"createdAt" timestamptz default now(),"updatedAt" timestamptz default now());
create table if not exists accounts (id text primary key,"userId" text references users on delete cascade,"accountId" text not null,"providerId" text not null,"accessToken" text,"refreshToken" text,"idToken" text,"accessTokenExpiresAt" timestamptz,"refreshTokenExpiresAt" timestamptz,scope text,password text,"createdAt" timestamptz default now(),"updatedAt" timestamptz default now(),unique("providerId","accountId"));
create table if not exists verifications (id text primary key,identifier text not null,value text not null,"expiresAt" timestamptz not null,"createdAt" timestamptz default now(),"updatedAt" timestamptz default now());
create table if not exists workspaces(id text primary key references users on delete cascade,"createdAt" timestamptz default now(),"updatedAt" timestamptz default now());
create table if not exists runs(id text primary key,data jsonb not null);
create table if not exists entries(id text primary key,workspace text not null references users on delete cascade,name text not null,parent text,run text references runs,starred boolean default false,"createdAt" timestamptz default now(),"updatedAt" timestamptz default now(),unique(workspace,id),foreign key(workspace,parent) references entries(workspace,id));
create table if not exists usage(id text primary key,count integer not null);
create or replace function move_entry(w text, item text, dest text) returns void language plpgsql as $$
begin
 perform 1 from workspaces where id=w for update;
 if dest is not null and (not exists(select 1 from entries where workspace=w and id=dest and run is null)
 or exists(with recursive tree as (select id from entries where workspace=w and id=item union select e.id from entries e join tree on e.parent=tree.id) select 1 from tree where id=dest))
 then raise exception 'Invalid folder'; end if;
 update entries set parent=dest,"updatedAt"=now() where workspace=w and id=item;
end;
$$;
