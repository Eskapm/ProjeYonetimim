CREATE TABLE "admin_notifications" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" text DEFAULT 'new_registration' NOT NULL,
	"user_id" varchar NOT NULL,
	"title" text NOT NULL,
	"message" text,
	"is_read" text DEFAULT 'false' NOT NULL,
	"read_at" timestamp,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "budget_items" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" varchar NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"quantity" numeric(10, 2) NOT NULL,
	"unit" text NOT NULL,
	"unit_price" numeric(12, 2) NOT NULL,
	"is_grubu" text NOT NULL,
	"rayic_grubu" text NOT NULL,
	"start_date" date,
	"end_date" date,
	"status" text DEFAULT 'Başlamadı' NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"actual_quantity" numeric(10, 2),
	"actual_unit_price" numeric(12, 2),
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "contract_line_items" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contract_id" varchar NOT NULL,
	"sequence_no" integer NOT NULL,
	"item_name" text NOT NULL,
	"unit" text NOT NULL,
	"quantity" numeric(15, 3) NOT NULL,
	"unit_price" numeric(15, 2) NOT NULL,
	"total" numeric(15, 2) NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "contracts" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" varchar NOT NULL,
	"party_type" text DEFAULT 'Müşteri' NOT NULL,
	"related_party_id" varchar,
	"contract_number" text,
	"title" text NOT NULL,
	"contract_type" text,
	"total_amount" numeric(15, 2) NOT NULL,
	"start_date" date,
	"end_date" date,
	"sign_date" date,
	"status" text DEFAULT 'Taslak' NOT NULL,
	"advance_payment_rate" numeric(5, 2) DEFAULT '0',
	"advance_deduction_rate" numeric(5, 2) DEFAULT '0',
	"retention_rate" numeric(5, 2) DEFAULT '0',
	"profit_margin" numeric(5, 2) DEFAULT '0',
	"payment_method" text,
	"description" text,
	"terms" text,
	"notes" text,
	"is_invoiced" text DEFAULT 'false',
	"vat_rate" integer DEFAULT 20,
	"subtotal" numeric(15, 2) DEFAULT '0',
	"vat_amount" numeric(15, 2) DEFAULT '0',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "custom_types" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" text NOT NULL,
	"value" text NOT NULL,
	"organization_id" varchar,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text DEFAULT '',
	"company_name" text,
	"contact_person" text,
	"phone" text,
	"email" text,
	"address" text,
	"contacts" jsonb DEFAULT '[]'::jsonb,
	"organization_id" varchar,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" varchar NOT NULL,
	"name" text NOT NULL,
	"category" text DEFAULT 'Diğer' NOT NULL,
	"file_url" text NOT NULL,
	"file_type" text,
	"file_size" integer,
	"description" text,
	"uploaded_by" varchar,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "enterprise_requests" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"status" text DEFAULT 'Bekliyor' NOT NULL,
	"admin_notes" text,
	"processed_by" varchar,
	"processed_at" timestamp,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "invitations" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" varchar NOT NULL,
	"email" varchar(255) NOT NULL,
	"role" text DEFAULT 'field_staff' NOT NULL,
	"token" varchar(64) NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"invited_by" varchar NOT NULL,
	"expires_at" timestamp NOT NULL,
	"accepted_at" timestamp,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_number" text NOT NULL,
	"type" text NOT NULL,
	"project_id" varchar,
	"customer_id" varchar,
	"subcontractor_id" varchar,
	"date" date NOT NULL,
	"due_date" date,
	"subtotal" numeric(12, 2) NOT NULL,
	"tax_rate" numeric(5, 2) DEFAULT '20' NOT NULL,
	"tax_amount" numeric(12, 2) NOT NULL,
	"total" numeric(12, 2) NOT NULL,
	"status" text DEFAULT 'Ödenmedi' NOT NULL,
	"paid_amount" numeric(12, 2) DEFAULT '0',
	"description" text,
	"notes" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "organization_members" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" varchar NOT NULL,
	"user_id" varchar NOT NULL,
	"role" text DEFAULT 'field_staff' NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"owner_id" varchar NOT NULL,
	"plan" text DEFAULT 'starter' NOT NULL,
	"max_users" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"consumed_at" timestamp,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "payment_plans" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" varchar NOT NULL,
	"contract_id" varchar,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"planned_amount" numeric(15, 2) NOT NULL,
	"actual_amount" numeric(15, 2) DEFAULT '0',
	"planned_date" date NOT NULL,
	"actual_date" date,
	"status" text DEFAULT 'Bekliyor' NOT NULL,
	"description" text,
	"transaction_id" varchar,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "progress_payment_line_items" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"progress_payment_id" varchar NOT NULL,
	"contract_line_item_id" varchar,
	"sequence_no" integer NOT NULL,
	"item_name" text NOT NULL,
	"unit" text NOT NULL,
	"contract_quantity" numeric(15, 3) NOT NULL,
	"previous_quantity" numeric(15, 3) DEFAULT '0',
	"current_quantity" numeric(15, 3) NOT NULL,
	"cumulative_quantity" numeric(15, 3) NOT NULL,
	"unit_price" numeric(15, 2) NOT NULL,
	"current_total" numeric(15, 2) NOT NULL,
	"cumulative_total" numeric(15, 2) NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "progress_payments" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" varchar NOT NULL,
	"payment_number" integer NOT NULL,
	"date" date NOT NULL,
	"description" text NOT NULL,
	"payment_direction" text DEFAULT 'Müşteriye' NOT NULL,
	"contract_id" varchar,
	"contract_type" text,
	"customer_id" varchar,
	"subcontractor_id" varchar,
	"work_completed" text,
	"transaction_ids" jsonb DEFAULT '[]'::jsonb,
	"amount" numeric(15, 2) NOT NULL,
	"contractor_fee_rate" numeric(5, 2) DEFAULT '0',
	"gross_amount" numeric(15, 2),
	"advance_deduction_rate" numeric(5, 2) DEFAULT '0',
	"advance_deduction" numeric(15, 2) DEFAULT '0',
	"net_payment" numeric(15, 2),
	"received_amount" numeric(15, 2) DEFAULT '0',
	"status" text DEFAULT 'Bekliyor' NOT NULL,
	"due_date" date,
	"notes" text,
	"linked_transaction_id" varchar,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"location" text,
	"area" numeric(10, 2),
	"start_date" date,
	"end_date" date,
	"status" text DEFAULT 'Planlama' NOT NULL,
	"description" text,
	"notes" text,
	"customer_id" varchar,
	"contract_id" varchar,
	"contract_type" text,
	"contract_amount" numeric(15, 2),
	"profit_margin" numeric(5, 2),
	"advance_payment" numeric(15, 2) DEFAULT '0',
	"advance_deduction_rate" numeric(5, 2) DEFAULT '0',
	"created_by" varchar,
	"organization_id" varchar,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "site_diary" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" varchar NOT NULL,
	"date" date NOT NULL,
	"weather" text,
	"work_done" text NOT NULL,
	"materials_used" text,
	"total_workers" integer,
	"total_hours" numeric(10, 2),
	"issues" text,
	"notes" text,
	"photos" text[],
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "subcontractors" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"type" text DEFAULT 'Taşeron',
	"contact_person" text,
	"phone" text,
	"email" text,
	"address" text,
	"specialty" text,
	"contacts" jsonb DEFAULT '[]'::jsonb,
	"organization_id" varchar,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "subscription_requests" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"plan" text NOT NULL,
	"period" text NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"status" text DEFAULT 'Bekliyor' NOT NULL,
	"notes" text,
	"admin_notes" text,
	"processed_by" varchar,
	"processed_at" timestamp,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" varchar,
	"title" text NOT NULL,
	"description" text,
	"start_date" date,
	"due_date" date,
	"status" text DEFAULT 'Beklemede' NOT NULL,
	"priority" text DEFAULT 'Orta',
	"progress" integer DEFAULT 0 NOT NULL,
	"assigned_to" text,
	"checklist" jsonb DEFAULT '[]'::jsonb,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "timesheets" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" varchar NOT NULL,
	"subcontractor_id" varchar,
	"date" date NOT NULL,
	"is_grubu" text NOT NULL,
	"worker_count" integer NOT NULL,
	"hours" numeric(5, 2) NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" varchar NOT NULL,
	"type" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"date" date NOT NULL,
	"description" text,
	"is_grubu" text,
	"rayic_grubu" text,
	"invoice_number" text,
	"subcontractor_id" varchar,
	"progress_payment_id" varchar,
	"income_kind" text,
	"customer_id" varchar,
	"linked_progress_payment_id" varchar,
	"payment_method" text,
	"check_due_date" date,
	"receipt_number" text,
	"expense_kind" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"password" text NOT NULL,
	"full_name" text,
	"email" text,
	"company_name" text,
	"country" text,
	"city" text,
	"phone" text,
	"role" text DEFAULT 'demo' NOT NULL,
	"subscription_plan" text,
	"subscription_start_date" timestamp,
	"subscription_end_date" timestamp,
	"stripe_customer_id" text,
	"stripe_subscription_id" text,
	"failed_attempts" integer DEFAULT 0,
	"locked_until" timestamp,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
