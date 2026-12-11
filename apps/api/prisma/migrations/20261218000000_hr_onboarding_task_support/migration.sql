-- B51, E7.2, decisión 61: una tarea de inducción puede llevar un soporte revisado por el antivirus;
-- es obligatorio en «induction» y «sst_induction» (lo exige la API al completar la tarea).
ALTER TABLE "hr_onboarding_tasks" ADD COLUMN "support_file_id" UUID;
