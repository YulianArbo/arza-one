-- B49 E7 — Chat público del sitio (decisiones 2 a 6 de E7 aprobadas el 03/12/2026). Las preguntas
-- frecuentes son otra clase de contenido del sitio, con el mismo ciclo de aprobación. El uso
-- «site_answer» de la IA lo hace un visitante sin sesión: es el único uso sin persona.
-- Solo expande: la versión anterior sigue funcionando.

ALTER TABLE "web_entries" DROP CONSTRAINT "web_entries_kind_check";
ALTER TABLE "web_entries"
    ADD CONSTRAINT "web_entries_kind_check" CHECK ("kind" IN ('project', 'news', 'faq'));
ALTER TABLE "web_entries" DROP CONSTRAINT "web_entries_category_check";
ALTER TABLE "web_entries" ADD CONSTRAINT "web_entries_category_check" CHECK (
    ("kind" = 'news' AND "category" IN ('update', 'event', 'offer', 'publication'))
    OR ("kind" <> 'news' AND "category" IS NULL)
);

ALTER TABLE "ai_use_cases" DROP CONSTRAINT "ai_use_cases_use_case_check";
ALTER TABLE "ai_use_cases"
    ADD CONSTRAINT "ai_use_cases_use_case_check" CHECK ("use_case" IN ('doc_search', 'doc_summary',
        'ticket_summary', 'ticket_reply', 'ticket_classify', 'pqrsf_reply', 'pqrsf_classify',
        'site_answer'));
ALTER TABLE "ai_prompts" DROP CONSTRAINT "ai_prompts_use_case_check";
ALTER TABLE "ai_prompts"
    ADD CONSTRAINT "ai_prompts_use_case_check" CHECK ("use_case" IN ('doc_search', 'doc_summary',
        'ticket_summary', 'ticket_reply', 'ticket_classify', 'pqrsf_reply', 'pqrsf_classify',
        'site_answer'));
ALTER TABLE "ai_requests" DROP CONSTRAINT "ai_requests_use_case_check";
ALTER TABLE "ai_requests"
    ADD CONSTRAINT "ai_requests_use_case_check" CHECK ("use_case" IN ('doc_search', 'doc_summary',
        'ticket_summary', 'ticket_reply', 'ticket_classify', 'pqrsf_reply', 'pqrsf_classify',
        'site_answer'));

ALTER TABLE "ai_requests" DROP CONSTRAINT "ai_requests_input_class_check";
ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_input_class_check" CHECK (
    "input_class" IN ('none', 'public', 'internal', 'confidential')
);

ALTER TABLE "ai_requests" ALTER COLUMN "user_id" DROP NOT NULL;
ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_visitor_check" CHECK (
    ("user_id" IS NULL) = ("use_case" = 'site_answer')
);
