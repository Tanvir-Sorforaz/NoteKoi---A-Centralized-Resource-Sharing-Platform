package com.notekoi.feature.review

enum class ReviewDestination(val isSubAdmin: Boolean) {
    // 8 CR / Co-CR pages
    CR_UPLOAD_QUEUE(isSubAdmin = false),
    CR_MODERATION_HISTORY(isSubAdmin = false),
    CR_BULK_PROMOTE(isSubAdmin = false),
    CR_STUDENT_VERIFICATION(isSubAdmin = false),
    CR_BATCH_DIRECTORY(isSubAdmin = false),
    CR_BATCH_REPORTS(isSubAdmin = false),
    CR_COURSE_CATEGORIES(isSubAdmin = false),
    CR_PROMOTION_REQUESTS(isSubAdmin = false),

    // 7 Sub Admin pages
    SUBADMIN_TEACHER_VERIFICATION(isSubAdmin = true),
    SUBADMIN_ROLES(isSubAdmin = true),
    SUBADMIN_STUDENTS(isSubAdmin = true),
    SUBADMIN_TEACHERS(isSubAdmin = true),
    SUBADMIN_REPORTS(isSubAdmin = true),
    SUBADMIN_DELETIONS(isSubAdmin = true),
    SUBADMIN_ESCALATIONS(isSubAdmin = true),
}
