import type {ContentLocale, ProfileTranslation, Teacher} from '../../lib/catalogue';
import type {Workspace} from '../../lib/model';

type CompleteTranslation=Required<ProfileTranslation>;
type Fixture={
 city:string;educationLevel:NonNullable<Teacher['educationLevel']>;field:string;certificate:string;
 bio:string;specialtyEn:string;translations:Partial<Record<ContentLocale,CompleteTranslation>>;
};
const fixtures:Record<string,Fixture>={
 'sample-sara':{
  city:'تهران',educationLevel:'master',field:'آموزش زبان انگلیسی',certificate:'گواهی نمونهٔ آموزش انگلیسی به بزرگسالان',
  bio:'در کلاس‌های مکالمه از موقعیت‌های واقعی مثل سفر، کار و گفت‌وگوهای روزمره استفاده می‌کنم. تمرین‌ها با سطح زبان‌آموز تنظیم می‌شوند و برای هر جلسه بازخورد مشخصی در نظر گرفته‌ام.',
  specialtyEn:'American and British English conversation',
  translations:{en:{name:'Sara Mehr',headline:'Conversation starts with everyday life',
   bio:'My conversation classes use real situations from travel, work and everyday life. I adapt practice to each learner’s level and give targeted feedback after class.',
   city:'Tehran',educationField:'Teaching English as a Foreign Language',
   certificateItems:['Sample certificate in teaching English to adults'],specialtyItems:['Everyday conversation','English for travel']}},
 },
 'sample-arman':{
  city:'شیراز',educationLevel:'bachelor',field:'زبان و ادبیات آلمانی',certificate:'گواهی نمونهٔ آموزش زبان آلمانی',
  bio:'آلمانی را با مکالمه‌های کوتاه و کاربردی شروع می‌کنیم. تمرین شنیدن و تلفظ را به موقعیت‌های روزمره وصل می‌کنم و برای مرور هر جلسه نمونه‌های کوتاه می‌دهم.',
  specialtyEn:'Beginner German and guided conversation',
  translations:{
   en:{name:'Arman Rad',headline:'Step by step toward speaking German',
    bio:'We start German with short, useful conversations. I connect listening and pronunciation practice to everyday situations and provide examples to review after each class.',
    city:'Shiraz',educationField:'German Language and Literature',
    certificateItems:['Sample certificate in German language teaching'],specialtyItems:['Beginner German','Guided conversation']},
   de:{name:'Arman Rad',headline:'Schritt für Schritt Deutsch sprechen',
    bio:'Wir beginnen mit kurzen, praktischen Gesprächen. Hörverstehen und Aussprache üben wir in Alltagssituationen. Nach jeder Stunde gibt es Beispiele zum Wiederholen.',
    city:'Schiras',educationField:'Deutsche Sprache und Literatur',
    certificateItems:['Musterzertifikat für Deutschunterricht'],specialtyItems:['Deutsch für Anfänger','Angeleitete Konversation']},
  },
 },
 'sample-leila':{
  city:'اصفهان',educationLevel:'master',field:'آموزش زبان فرانسه',certificate:'گواهی نمونهٔ آموزش فرانسه به غیرفرانسه‌زبانان',
  bio:'در کلاس فرانسه با گفت‌وگو، تمرین شنیداری و مثال‌های واقعی پیش می‌رویم. تمرین‌های تلفظ را متناسب با هدف زبان‌آموز انتخاب می‌کنم و برای ادامهٔ تمرین راهنمای کوتاه می‌دهم.',
  specialtyEn:'Everyday French and pronunciation',
  translations:{
   en:{name:'Leila Navid',headline:'French beyond vocabulary lists',
    bio:'We learn French through conversation, listening and real examples. I tailor pronunciation exercises to each learner’s goals and share a short guide for further practice.',
    city:'Isfahan',educationField:'Teaching French as a Foreign Language',
    certificateItems:['Sample certificate in teaching French as a foreign language'],specialtyItems:['Everyday French','Pronunciation']},
   fr:{name:'Leila Navid',headline:'Le français au-delà des listes de mots',
    bio:'Nous travaillons le français à travers la conversation, la compréhension orale et des exemples concrets. Les exercices de prononciation s’adaptent à vos objectifs.',
    city:'Ispahan',educationField:'Français langue étrangère',
    certificateItems:['Exemple de certificat en enseignement du français langue étrangère'],specialtyItems:['Français du quotidien','Prononciation']},
  },
 },
};
const oldBio=['این یک پرتفولیوی نمونه','این پروفایل نمونه است','این یک معرفی نمونه'];
function fillTranslation(fallback:CompleteTranslation,current?:ProfileTranslation){
 return {
  name:current?.name||fallback.name,headline:current?.headline||fallback.headline,bio:current?.bio||fallback.bio,
  city:current?.city||fallback.city,educationField:current?.educationField||fallback.educationField,
  certificateItems:current?.certificateItems?.length?current.certificateItems:fallback.certificateItems,
  specialtyItems:current?.specialtyItems?.length?current.specialtyItems:fallback.specialtyItems,
 };
}
export function fillSampleProfiles(teachers:Teacher[],workspaces:Record<string,{data:Workspace}>){
 for(const teacher of teachers){
  const f=fixtures[teacher.id];
  if(!f||!teacher.sample)continue;
  teacher.contentLocale??='fa';
  teacher.city||=f.city;
  if(!teacher.bio||oldBio.some(prefix=>teacher.bio.startsWith(prefix)))teacher.bio=f.bio;
  teacher.educationLevel??=f.educationLevel;
  teacher.educationField||=f.field;
  if(!teacher.education||teacher.education==='محل درج تحصیلات معلم')teacher.education=f.field;
  if(!teacher.certificates||teacher.certificates==='محل درج گواهی‌های واقعی')teacher.certificates=f.certificate;
  if(!teacher.certificateItems?.length)teacher.certificateItems=[teacher.certificates];
  if(!teacher.specialtyItems?.length)teacher.specialtyItems=teacher.specialties.split(/[,،]/).map(item=>item.trim()).filter(Boolean);
  teacher.teachingLanguages??=teacher.languages;
  const translations=teacher.translations??={};
  for(const locale of ['en','de','fr'] as const){
   const fallback=f.translations[locale];
   if(fallback)translations[locale]=fillTranslation(fallback,translations[locale]);
  }
  const profile=workspaces[teacher.id]?.data.profile;
  if(profile){
   profile.gender??=teacher.gender;
   profile.nameFa||=teacher.name;
   profile.nameEn||=f.translations.en?.name;
   profile.specializationEn||=f.specialtyEn;
   profile.bio||=teacher.bio;
  }
 }
}
