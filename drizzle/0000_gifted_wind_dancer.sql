CREATE TABLE "resumes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"slug" text DEFAULT 'master' NOT NULL,
	"title" text DEFAULT 'Master Resume' NOT NULL,
	"data" jsonb NOT NULL,
	"pdf_base64" text,
	"is_published" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"github_username" text NOT NULL,
	"display_name" text,
	"avatar_url" text,
	"github_access_token_enc" text,
	"byok_provider" text,
	"byok_api_key_enc" text,
	"auto_sync_enabled" boolean DEFAULT false NOT NULL,
	"ingest_token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_github_username_unique" UNIQUE("github_username")
);
