import {sqliteTable,integer,text} from 'drizzle-orm/sqlite-core'
export const board=sqliteTable('board',{id:integer().primaryKey(),revision:integer().notNull(),content:text().notNull()})
export const accounts=sqliteTable('accounts',{uid:text().primaryKey(),email:text().notNull(),level:text().notNull().default('member'),firstName:text(),lastName:text()})
export const principal=sqliteTable('principal',{id:integer().primaryKey(),uid:text().notNull()})
export const invitations=sqliteTable('invitations',{
 email:text().primaryKey(), id:text().notNull().unique(), level:text().notNull(),
 created:integer().notNull(), expires:integer().notNull(), person:integer(), delivery:text()
})
export const gmail=sqliteTable('gmail',{id:integer().primaryKey(),endpoint:text().notNull()})
export const credentials=sqliteTable('credentials',{
 uid:text().primaryKey(),email:text().notNull().unique(),salt:text().notNull(),verifier:text().notNull(),verified:integer().notNull()
})
export const sessions=sqliteTable('sessions',{digest:text().primaryKey(),uid:text().notNull(),expires:integer().notNull()})
export const throttles=sqliteTable('throttles',{key:text().primaryKey(),count:integer().notNull(),expires:integer().notNull()})
export const jobCards=sqliteTable('job_cards',{
 task:integer().primaryKey(),code:text().notNull().unique(),team:text().notNull(),expires:integer().notNull()
})
export const lineSetup=sqliteTable('line_setup',{
 id:integer().primaryKey(),sealed:text().notNull(),bot:text().notNull(),candidate:text(),gid:text(),label:text(),pair:text(),until:integer(),enabled:integer().notNull()
})
export const lineDelivery=sqliteTable('line_delivery',{
 task:integer().primaryKey(),revision:integer().notNull(),status:text().notNull(),stamp:integer().notNull(),requestId:text().notNull()
})
export const lineGroups=sqliteTable('line_groups',{
 gid:text().primaryKey(),key:text().notNull().unique(),label:text().notNull(),legacy:integer().notNull().default(0),intake:integer().notNull().default(0),lastIntake:integer(),intakeResult:text()
})
export const factors=sqliteTable('factors',{uid:text().primaryKey(),sealed:text().notNull(),step:integer().notNull(),recovery:text().notNull()})
export const challenges=sqliteTable('challenges',{subject:text().primaryKey(),proof:text().notNull(),expires:integer().notNull(),tries:integer().notNull()})
export const history=sqliteTable('history',{id:integer().primaryKey(),stamp:integer().notNull(),actor:text().notNull(),action:text().notNull(),detail:text().notNull()})
export const snapshots=sqliteTable('snapshots',{revision:integer().primaryKey(),stamp:integer().notNull(),content:text().notNull()})
export const directLine=sqliteTable('direct_line',{person:integer().primaryKey(),binding:text().notNull(),pair:text().unique(),expires:integer().notNull(),recipient:text(),peer:text().unique()})

export const lineRequests=sqliteTable('line_requests',{
 id:text().primaryKey(),source:text().notNull(),label:text().notNull(),message:text().notNull(),
 detection:text(),received:integer().notNull(),status:text().notNull().default('pending'),task:integer(),actor:text(),decided:integer()
})

export const lineRules=sqliteTable('line_rules',{id:integer().primaryKey(),content:text().notNull(),revision:integer().notNull()})
