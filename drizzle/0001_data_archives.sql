CREATE TABLE "data_archives" (
	"table_name" text NOT NULL,
	"date_utc" text NOT NULL,
	"object_key" text NOT NULL,
	"row_count" integer NOT NULL,
	"bytes" integer NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "data_archives_table_name_date_utc_pk" PRIMARY KEY("table_name","date_utc")
);
