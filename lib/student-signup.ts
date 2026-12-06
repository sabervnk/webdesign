import {z} from 'zod';
import {contactEmailValid,inferPhoneCountry,internationalPhone} from './country-contact.ts';
import {isVeryWeakPassword,passwordValid} from './password-policy.ts';

export const studentSignupSchema=z.object({
 name:z.string().trim().min(2).max(100),
 username:z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_.-]{2,39}$/),
 email:z.string().trim().toLowerCase().refine(contactEmailValid),
 phone:z.string().trim().max(26).transform(value=>internationalPhone(value,inferPhoneCountry(value))).refine(Boolean),
 password:z.string().refine(passwordValid).refine(password=>!isVeryWeakPassword(password)),
});
export const studentSignupPrefix='student-signup-';
