export const tables = [
  "accounts",
  "sessions",
  "settings",
  "drafts",
  "members",
  "invites",
  "applications",
  "versions",
  "messages",
  "tickets",
  "assignments",
  "audit",
  "publications",
  "certificates",
  "appeals",
  "awards",
  "reports",
  "payments",
  "opinions",
];
export const schema = `
CREATE TABLE IF NOT EXISTS accounts(login text primary key,name text,role text,hash text not null,must_change boolean not null default false,disabled boolean not null default false,created bigint);
CREATE TABLE IF NOT EXISTS sessions(token text primary key,login text,expires bigint);
CREATE TABLE IF NOT EXISTS settings(key text primary key,value jsonb);
CREATE TABLE IF NOT EXISTS drafts(year int,phone text,data jsonb,primary key(year,phone));
CREATE TABLE IF NOT EXISTS members(year int,phone text,leader text,primary key(year,phone));
CREATE TABLE IF NOT EXISTS invites(id text primary key,year int,phone text,leader text,title text,role text,state text,expires bigint,unique(year,phone,leader));
CREATE TABLE IF NOT EXISTS applications(year int,phone text,code text unique,revision int,status text,amount bigint,data jsonb,received bigint,regional numeric,final numeric,anonymous text,primary key(year,phone));
CREATE TABLE IF NOT EXISTS versions(code text,revision int,data jsonb,received bigint,primary key(code,revision));
CREATE TABLE IF NOT EXISTS messages(year int,phone text,body text,at_time bigint);
CREATE TABLE IF NOT EXISTS tickets(id text primary key,year int,phone text,body text,answer text);
CREATE TABLE IF NOT EXISTS assignments(code text,expert text,stage text,points numeric,levels jsonb,reason text,primary key(code,expert,stage));
CREATE TABLE IF NOT EXISTS audit(actor text,action text,ref text,at_time timestamptz default now());
CREATE TABLE IF NOT EXISTS publications(year int,code text primary key,title text,region text,grant_type text,score numeric,amount bigint);
CREATE TABLE IF NOT EXISTS certificates(code text primary key,holder text,kind text,valid boolean,created bigint);
CREATE TABLE IF NOT EXISTS appeals(id text primary key,code text,body text,decision text,created bigint);
CREATE TABLE IF NOT EXISTS awards(code text primary key,year int,amount bigint,protocol text,contract text,accepted boolean default false);
CREATE TABLE IF NOT EXISTS reports(id text primary key,code text,kind text,body text,submitted bigint,review text);
CREATE TABLE IF NOT EXISTS payments(bank_id text primary key,code text,part int,amount bigint,creator text,approved_by text,proof text);
CREATE TABLE IF NOT EXISTS opinions(appeal text,actor text,decision text,primary key(appeal,actor));
`;
