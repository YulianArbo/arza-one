import { Inject, Module } from '@nestjs/common';

import { CONFIG } from '../../../platform/config/config.module.js';
import type { Env } from '../../../platform/config/env-schema.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { IamModule } from '../../iam/index.js';
import { DocModule } from '../../doc/index.js';
import { PersonalDataRegistry } from '../../privacy/index.js';
import { hrPersonalData } from '../application/hr-personal-data.js';
import { CandidateStageUseCase } from '../application/candidate-stage.js';
import { CandidateList } from '../application/candidate-list.js';
import { CandidateEvaluations } from '../application/candidate-evaluations.js';
import { CandidateRegistration } from '../application/candidate-registration.js';
import { DisciplinaryCases } from '../application/disciplinary-cases.js';
import { DisciplinaryFaults } from '../application/disciplinary-faults.js';
import { WorkRules } from '../application/work-rules.js';
import { DisciplinaryMemos } from '../application/disciplinary-memos.js';
import { OwnDisciplinaryMemos } from '../application/disciplinary-memos-own.js';
import { OwnDisciplinaryCases } from '../application/disciplinary-own.js';
import { DisciplinaryReviews } from '../application/disciplinary-reviews.js';
import { VacanciesUseCase } from '../application/vacancies.js';
import { Hiring } from '../application/hiring.js';
import { EmployeeRecords } from '../application/employee-records.js';
import { EmployeeRegistration } from '../application/employee-registration.js';
import { PositionAssignments } from '../application/position-assignments.js';
import { EmployeeChecklists } from '../application/employee-checklists.js';
import { EmployeeFile } from '../application/employee-file.js';
import { ContractDocument } from '../application/contract-document.js';
import { ContractAmendments } from '../application/contract-amendments.js';
import { ContractPreparation } from '../application/contract-preparation.js';
import { LaborContracts } from '../application/labor-contracts.js';
import { PeopleReports } from '../application/people-reports.js';
import { EmployeePhoto } from '../application/employee-photo.js';
import { EmployeeSite } from '../application/employee-site.js';
import { EmployeeAccessLogs } from '../application/employee-access-log.js';
import { EmployeeRecordSections } from '../application/employee-record.js';
import { EmployeeSearch } from '../application/employee-search.js';
import { EmployeeFileHistory } from '../application/employee-file-history.js';
import { MyFile } from '../application/my-file.js';
import { PositionFileRequirementsUseCase } from '../application/position-file-requirements.js';
import { EmployeeContacts } from '../application/employee-contact.js';
import { EmploymentCertificates } from '../application/employment-certificates.js';
import { PublicCertificates } from '../application/certificate-public.js';
import { EmployeeChanges } from '../application/employee-changes.js';
import { LeaveDecisions } from '../application/leave-decisions.js';
import { LeaveRequests } from '../application/leave-requests.js';
import { MySpaceQueries } from '../application/my-space.js';
import { MyTasks } from '../application/my-tasks.js';
import { Offboardings } from '../application/offboardings.js';
import { OvertimeDecisions } from '../application/overtime-decisions.js';
import { OvertimeRequests } from '../application/overtime-requests.js';
import { PayrollNovelties } from '../application/payroll-novelties.js';
import { PayrollPeriods } from '../application/payroll-periods.js';
import { PerformanceReviews } from '../application/performance-reviews.js';
import { Trainings } from '../application/trainings.js';
import { BoardPosts } from '../application/board-posts.js';
import { CourseOffers } from '../application/course-offers.js';
import { CourseEnrollments } from '../application/course-enrollments.js';
import { TrainingPartners } from '../application/training-partners.js';
import { MyWellbeing } from '../application/my-wellbeing.js';
import { MyCourses } from '../application/my-courses.js';
import { WellbeingLinks } from '../application/wellbeing-links.js';
import { InternalTrainingActions } from '../application/internal-training-actions.js';
import { InternalTrainingAttempts } from '../application/internal-training-attempts.js';
import { InternalTrainingCopy } from '../application/internal-training-copy.js';
import { InternalTrainingQuestions } from '../application/internal-training-questions.js';
import { InternalTrainingReports } from '../application/internal-training-reports.js';
import { MyTrainingQuiz } from '../application/my-training-quiz.js';
import { InternalTrainingFollowUp } from '../application/internal-training-follow-up.js';
import { InternalTrainingMaterials } from '../application/internal-training-materials.js';
import { InternalTrainings } from '../application/internal-trainings.js';
import { MyInternalTrainings } from '../application/my-internal-trainings.js';
import { AbsencesController } from './absences.controller.js';
import { CandidateStageController } from './candidate-stage.controller.js';
import { DevelopmentController } from './development.controller.js';
import { DisciplineController } from './discipline.controller.js';
import { DisciplineAppealsController } from './discipline-appeals.controller.js';
import { MyWorkRulesController, WorkRulesController } from './work-rules.controller.js';
import { DisciplineFaultsController } from './discipline-faults.controller.js';
import { DisciplineMemosController } from './discipline-memos.controller.js';
import { MyDisciplineController } from './my-discipline.controller.js';
import { MyMemosController } from './my-memos.controller.js';
import { EmploymentController } from './employment.controller.js';
import { PositionsController } from './positions.controller.js';
import { EmployeeChecklistsController } from './employee-checklists.controller.js';
import { OnboardingSupportController } from './onboarding-support.controller.js';
import { EmployeeFileController } from './employee-file.controller.js';
import { ContractDocumentController } from './contract-document.controller.js';
import { ContractAmendmentsController } from './contract-amendments.controller.js';
import { ContractPreparationController } from './contract-preparation.controller.js';
import { PeopleReportsController } from './people-reports.controller.js';
import { LaborContractsController } from './labor-contracts.controller.js';
import { EmployeePhotoController } from './employee-photo.controller.js';
import { EmployeeRecordController } from './employee-record.controller.js';
import { EmployeeSiteController } from './employee-site.controller.js';
import { MyFileController } from './my-file.controller.js';
import { PositionFileRequirementsController } from './position-file-requirements.controller.js';
import { MySpaceController } from './my-space.controller.js';
import { MyContactController } from './my-contact.controller.js';
import { HrSupportLinks } from '../application/support-links.js';
import { HrSupportLinksController } from './support-links.controller.js';
import { EmploymentCertificatesController } from './employment-certificates.controller.js';
import { PublicCertificatesController } from './public-certificates.controller.js';
import { EmployeeChangesController } from './employee-changes.controller.js';
import { MyTeamController } from './my-team.controller.js';
import { OffboardingController } from './offboarding.controller.js';
import { OvertimeController } from './overtime.controller.js';
import { PayrollController } from './payroll.controller.js';
import { VacanciesController } from './vacancies.controller.js';
import { BoardPostsController } from './board-posts.controller.js';
import { CoursesController } from './courses.controller.js';
import { MyWellbeingController } from './my-wellbeing.controller.js';
import { InternalTrainingActionsController } from './internal-training-actions.controller.js';
import { InternalTrainingQuestionsController } from './internal-training-questions.controller.js';
import { InternalTrainingReportsController } from './internal-training-reports.controller.js';
import { MyTrainingQuizController } from './my-training-quiz.controller.js';
import { InternalTrainingsController } from './internal-trainings.controller.js';
import { MyInternalTrainingsController } from './my-internal-trainings.controller.js';

@Module({
  imports: [IamModule, DocModule],
  controllers: [
    VacanciesController,
    CandidateStageController,
    EmploymentController,
    EmployeeRecordController,
    PositionsController,
    EmployeeChecklistsController,
    OnboardingSupportController,
    EmployeeFileController,
    EmployeePhotoController,
    EmployeeSiteController,
    ContractDocumentController,
    ContractAmendmentsController,
    ContractPreparationController,
    LaborContractsController,
    PeopleReportsController,
    MyFileController,
    PositionFileRequirementsController,
    AbsencesController,
    OvertimeController,
    PayrollController,
    DevelopmentController,
    BoardPostsController,
    CoursesController,
    MyWellbeingController,
    InternalTrainingsController,
    InternalTrainingActionsController,
    InternalTrainingQuestionsController,
    InternalTrainingReportsController,
    MyTrainingQuizController,
    MyInternalTrainingsController,
    DisciplineController,
    DisciplineFaultsController,
    WorkRulesController,
    MyWorkRulesController,
    DisciplineAppealsController,
    DisciplineMemosController,
    MyDisciplineController,
    MyMemosController,
    OffboardingController,
    MyTeamController,
    MySpaceController,
    MyContactController,
    EmployeeChangesController,
    EmploymentCertificatesController,
    PublicCertificatesController,
    HrSupportLinksController,
  ],
  providers: [
    VacanciesUseCase,
    CandidateStageUseCase,
    CandidateRegistration,
    CandidateList,
    CandidateEvaluations,
    Hiring,
    EmployeeRecords,
    EmployeeRecordSections,
    EmployeeSearch,
    EmployeeAccessLogs,
    EmployeeRegistration,
    PositionAssignments,
    EmployeeChecklists,
    EmployeeFile,
    EmployeePhoto,
    EmployeeSite,
    ContractDocument,
    ContractAmendments,
    ContractPreparation,
    LaborContracts,
    PeopleReports,
    EmployeeFileHistory,
    MyFile,
    PositionFileRequirementsUseCase,
    EmployeeContacts,
    EmployeeChanges,
    EmploymentCertificates,
    PublicCertificates,
    LeaveRequests,
    LeaveDecisions,
    OvertimeRequests,
    OvertimeDecisions,
    PayrollNovelties,
    PayrollPeriods,
    PerformanceReviews,
    Trainings,
    BoardPosts,
    CourseOffers,
    CourseEnrollments,
    TrainingPartners,
    MyWellbeing,
    MyCourses,
    WellbeingLinks,
    InternalTrainings,
    InternalTrainingActions,
    InternalTrainingQuestions,
    InternalTrainingAttempts,
    InternalTrainingReports,
    InternalTrainingCopy,
    MyTrainingQuiz,
    InternalTrainingMaterials,
    InternalTrainingFollowUp,
    MyInternalTrainings,
    DisciplinaryCases,
    DisciplinaryFaults,
    WorkRules,
    DisciplinaryMemos,
    DisciplinaryReviews,
    OwnDisciplinaryCases,
    OwnDisciplinaryMemos,
    Offboardings,
    MyTasks,
    MySpaceQueries,
    HrSupportLinks,
    // Los textos del proceso disciplinario se cifran con FIELD_ENCRYPTION_KEY (numeral 12.4).
    {
      provide: FieldCipher,
      useFactory: (config: Env) => new FieldCipher(config.FIELD_ENCRYPTION_KEY),
      inject: [CONFIG],
    },
  ],
})
export class HrModule {
  /** Le presta a Privacidad lo que Talento humano guarda de cada titular (B42). */
  constructor(
    @Inject(PersonalDataRegistry) registry: PersonalDataRegistry,
    @Inject(FieldCipher) cipher: FieldCipher,
  ) {
    registry.register(hrPersonalData(cipher));
  }
}
