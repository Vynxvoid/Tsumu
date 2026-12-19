CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE "public"."publisher_type" AS ENUM('community', 'organization', 'upstream', 'tsumu');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "public"."skill_status" AS ENUM('draft', 'published', 'deprecated', 'quarantined', 'removed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "public"."source_provider" AS ENUM('skills_sh', 'github', 'community', 'manual', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "public"."ref_type" AS ENUM('commit', 'tag', 'branch', 'unknown');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "public"."version_kind" AS ENUM('semver', 'commit', 'snapshot', 'unknown');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "publishers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(80) NOT NULL,
  "display_name" varchar(120) NOT NULL,
  "publisher_type" "publisher_type" NOT NULL,
  "homepage_url" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "skills" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "namespace" varchar(80) NOT NULL,
  "slug" varchar(64) NOT NULL,
  "canonical_id" varchar(180) NOT NULL,
  "name" varchar(64) NOT NULL,
  "description" varchar(1024) NOT NULL,
  "license_declared" varchar(255),
  "compatibility" varchar(500),
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "allowed_tools" text,
  "raw_frontmatter" jsonb,
  "status" "skill_status" DEFAULT 'draft' NOT NULL,
  "publisher_id" uuid,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "published_at" timestamptz
);

CREATE TABLE IF NOT EXISTS "skill_sources" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "skill_id" uuid NOT NULL,
  "provider" "source_provider" NOT NULL,
  "source_url" text NOT NULL,
  "repository_url" text,
  "directory_path" text,
  "ref_type" "ref_type" DEFAULT 'unknown' NOT NULL,
  "ref_value" text,
  "source_external_id" text,
  "is_primary" boolean DEFAULT false NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "last_seen_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "skill_versions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "skill_id" uuid NOT NULL,
  "source_id" uuid,
  "version_label" varchar(100) NOT NULL,
  "version_kind" "version_kind" NOT NULL,
  "source_commit_sha" varchar(64),
  "content_sha256" char(64),
  "is_immutable" boolean DEFAULT false NOT NULL,
  "release_notes" text,
  "manifest" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "tags" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(64) NOT NULL,
  "label" varchar(80) NOT NULL
);

CREATE TABLE IF NOT EXISTS "skill_tags" (
  "skill_id" uuid NOT NULL,
  "tag_id" uuid NOT NULL,
  CONSTRAINT "skill_tags_pk" PRIMARY KEY("skill_id","tag_id")
);

DO $$ BEGIN
  ALTER TABLE "skills" ADD CONSTRAINT "skills_publisher_id_publishers_id_fk" FOREIGN KEY ("publisher_id") REFERENCES "public"."publishers"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "skill_sources" ADD CONSTRAINT "skill_sources_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "skill_versions" ADD CONSTRAINT "skill_versions_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "skill_versions" ADD CONSTRAINT "skill_versions_source_id_skill_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."skill_sources"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "skill_tags" ADD CONSTRAINT "skill_tags_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "skill_tags" ADD CONSTRAINT "skill_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "publishers_slug_uq" ON "publishers" USING btree ("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "skills_namespace_slug_uq" ON "skills" USING btree ("namespace","slug");
CREATE UNIQUE INDEX IF NOT EXISTS "skills_canonical_id_uq" ON "skills" USING btree ("canonical_id");
CREATE INDEX IF NOT EXISTS "skills_status_published_at_idx" ON "skills" USING btree ("status","published_at");
CREATE INDEX IF NOT EXISTS "skills_name_idx" ON "skills" USING btree ("name");
CREATE INDEX IF NOT EXISTS "skills_search_idx" ON "skills" USING gin (to_tsvector('english', coalesce("name",'') || ' ' || coalesce("description",'')));

CREATE INDEX IF NOT EXISTS "skill_sources_skill_id_idx" ON "skill_sources" USING btree ("skill_id");
CREATE INDEX IF NOT EXISTS "skill_sources_provider_idx" ON "skill_sources" USING btree ("provider");
CREATE UNIQUE INDEX IF NOT EXISTS "skill_sources_identity_uq" ON "skill_sources" USING btree ("skill_id","provider","source_url",coalesce("directory_path",''),coalesce("ref_value",''));

CREATE UNIQUE INDEX IF NOT EXISTS "skill_versions_skill_label_uq" ON "skill_versions" USING btree ("skill_id","version_label");
CREATE INDEX IF NOT EXISTS "skill_versions_skill_created_idx" ON "skill_versions" USING btree ("skill_id","created_at");
CREATE INDEX IF NOT EXISTS "skill_versions_source_idx" ON "skill_versions" USING btree ("source_id");

CREATE UNIQUE INDEX IF NOT EXISTS "tags_slug_uq" ON "tags" USING btree ("slug");
CREATE INDEX IF NOT EXISTS "skill_tags_tag_id_idx" ON "skill_tags" USING btree ("tag_id");
