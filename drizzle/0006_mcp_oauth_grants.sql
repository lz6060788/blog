CREATE TABLE "mcp_oauth_grants" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"client_binding" text NOT NULL,
	"challenge" text,
	"scope" text NOT NULL,
	"access_hash" text,
	"refresh_hash" text,
	"access_expires_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "mcp_oauth_grants_access_hash_unique" UNIQUE("access_hash"),
	CONSTRAINT "mcp_oauth_grants_refresh_hash_unique" UNIQUE("refresh_hash")
);
--> statement-breakpoint
ALTER TABLE "mcp_oauth_grants" ADD CONSTRAINT "mcp_oauth_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
