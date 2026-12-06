export const validationMessages = {
 required: ['این فیلد را تکمیل کنید.', 'Complete this field.', 'فیلد الزامی'],
 email: ['یک نشانی ایمیل معتبر وارد کنید.', 'Enter a valid email address.', 'ایمیل نامعتبر'],
 url: ['یک نشانی وب معتبر وارد کنید.', 'Enter a valid web address.', 'نشانی وب نامعتبر'],
 format: ['مقدار را طبق قالب خواسته‌شده وارد کنید.', 'Use the requested format.', 'قالب نامعتبر'],
 short: ['تعداد نویسه‌های واردشده کمتر از حداقل است.', 'Enter at least the minimum number of characters.', 'متن کوتاه'],
 long: ['تعداد نویسه‌های واردشده بیشتر از حد مجاز است.', 'Shorten this entry to the allowed length.', 'متن بلند'],
 minimum: ['مقدار از حداقل مجاز کمتر است.', 'Enter a value at or above the minimum.', 'کمتر از حداقل'],
 maximum: ['مقدار از حداکثر مجاز بیشتر است.', 'Enter a value at or below the maximum.', 'بیشتر از حداکثر'],
 step: ['یک مقدار با فاصلهٔ مجاز وارد کنید.', 'Enter a value using the allowed increments.', 'گام نامعتبر'],
 number: ['یک عدد معتبر وارد کنید.', 'Enter a valid number.', 'عدد نامعتبر'],
 invalid: ['مقدار این فیلد را بررسی کنید.', 'Check the value in this field.', 'مقدار نامعتبر'],
} as const;
export type ValidationReason=keyof typeof validationMessages;
export const validationCopyKey=(reason:ValidationReason)=>'validation.'+reason;

export const confirmationMessages = {
 title:['تأیید عملیات','Confirm action','عنوان پنجرهٔ تأیید'],
 accept:['تأیید','Confirm','دکمهٔ تأیید'],
 cancel:['انصراف','Cancel','دکمهٔ انصراف'],
 demoReset:['تغییرات همین نسخهٔ نمایشی بازنشانی شوند؟','Reset changes in this demo?','بازنشانی دمو'],
 postDelete:['این نوشته برای همیشه حذف شود؟','Permanently delete this post?','حذف نوشته'],
 mediaDelete:['این فایل از کتابخانه حذف شود؟','Delete this file from the library?','حذف رسانه'],
 noteDelete:['این یادداشت حذف شود؟','Delete this note?','حذف یادداشت'],
 copyReset:['متن این زبان به مقدار پیش‌فرض برگردد؟','Restore the default text for this language?','بازنشانی متن'],
 teacherDelete:['«{name}» و پرونده‌ها، کلاس‌ها و حساب‌های وابسته برای همیشه حذف شوند؟','Permanently delete {name} and linked records, classes and accounts?','حذف معلم'],
 teacherSuspend:['ورود «{name}» تعلیق شود؟','Suspend sign-in for {name}?','تعلیق معلم'],
 teacherActivate:['ورود «{name}» دوباره فعال شود؟','Restore sign-in for {name}?','فعال‌کردن معلم'],
 accountDelete:['«{name}» و تمام اطلاعات وابسته برای همیشه حذف شوند؟','Permanently delete {name} and all linked information?','حذف حساب'],
 learnerActivate:['زبان‌آموز فعال شود؟','Reactivate this learner?','فعال‌کردن زبان‌آموز'],
 learnerSuspend:['زبان‌آموز تعلیق شود؟','Suspend this learner?','تعلیق زبان‌آموز'],
 sessionActivate:['جلسه فعال شود؟','Reactivate this class session?','فعال‌کردن جلسه'],
 sessionSuspend:['جلسه تعلیق شود؟','Suspend this class session?','تعلیق جلسه'],
 learnerDelete:['«{name}» و همهٔ کلاس‌ها و اطلاعاتش برای همیشه حذف شوند؟','Permanently delete {name} and their classes and information?','حذف زبان‌آموز'],
} as const;
export type ConfirmationReason=keyof typeof confirmationMessages;
export const confirmationCopyKey=(reason:ConfirmationReason)=>'confirmation.'+reason;
