CREATE TABLE "analysis_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submission_id" uuid NOT NULL,
	"prompt_version" text NOT NULL,
	"model" text NOT NULL,
	"overall_score" smallint NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_results_submission_id_unique" UNIQUE("submission_id"),
	CONSTRAINT "analysis_results_overall_score_check" CHECK ("analysis_results"."overall_score" >= 0 and "analysis_results"."overall_score" <= 100)
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"company_name" text NOT NULL,
	"job_title" text NOT NULL,
	"job_description" text NOT NULL,
	"file_key" text NOT NULL,
	"file_name" text NOT NULL,
	"file_size" integer NOT NULL,
	"mime_type" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"analyzing_started_at" timestamp with time zone,
	"failure_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submissions_status_check" CHECK ("submissions"."status" in ('pending', 'analyzing', 'complete', 'failed')),
	CONSTRAINT "submissions_failure_code_check" CHECK ("submissions"."failure_code" is null or "submissions"."failure_code" in ('timeout', 'invalid_output', 'provider_error', 'extraction_failed', 'interrupted'))
);
--> statement-breakpoint
ALTER TABLE "analysis_results" ADD CONSTRAINT "analysis_results_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "submissions_user_created_idx" ON "submissions" USING btree ("user_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "submissions_user_company_idx" ON "submissions" USING btree ("user_id","company_name");--> statement-breakpoint
CREATE INDEX "submissions_user_job_title_idx" ON "submissions" USING btree ("user_id","job_title");--> statement-breakpoint
CREATE UNIQUE INDEX "submissions_file_key_idx" ON "submissions" USING btree ("file_key");