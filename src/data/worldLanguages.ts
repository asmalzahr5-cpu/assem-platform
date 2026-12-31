export type LanguageDirection = 'rtl' | 'ltr';

export interface WorldLanguage {
  code: string;
  nativeName: string;
  nameAr: string;
  nameEn: string;
  dir: LanguageDirection;
  popular?: boolean;
  speechCode?: string;
}

const RTL_CODES = new Set([
  'ar',
  'ar-SA',
  'ar-EG',
  'fa',
  'ur',
  'ps',
  'he',
  'sd',
  'ckb',
  'dv',
  'yi',
  'ug',
  'ks',
  'arc',
  'prs',
]);

export function getLanguageDirection(code: string): LanguageDirection {
  const base = code.split('-')[0].toLowerCase();
  if (RTL_CODES.has(code) || RTL_CODES.has(base)) return 'rtl';
  return 'ltr';
}

export const WORLD_LANGUAGES: WorldLanguage[] = [
  // Popular / Major World Languages (shown first in quick grid)
  { code: 'ar', nativeName: 'العربية', nameAr: 'العربية', nameEn: 'Arabic', dir: 'rtl', popular: true, speechCode: 'ar-SA' },
  { code: 'en', nativeName: 'English', nameAr: 'الإنجليزية', nameEn: 'English', dir: 'ltr', popular: true, speechCode: 'en-US' },
  { code: 'fr', nativeName: 'Français', nameAr: 'الفرنسية', nameEn: 'French', dir: 'ltr', popular: true, speechCode: 'fr-FR' },
  { code: 'es', nativeName: 'Español', nameAr: 'الإسبانية', nameEn: 'Spanish', dir: 'ltr', popular: true, speechCode: 'es-ES' },
  { code: 'de', nativeName: 'Deutsch', nameAr: 'الألمانية', nameEn: 'German', dir: 'ltr', popular: true, speechCode: 'de-DE' },
  { code: 'tr', nativeName: 'Türkçe', nameAr: 'التركية', nameEn: 'Turkish', dir: 'ltr', popular: true, speechCode: 'tr-TR' },
  { code: 'ru', nativeName: 'Русский', nameAr: 'الروسية', nameEn: 'Russian', dir: 'ltr', popular: true, speechCode: 'ru-RU' },
  { code: 'zh-CN', nativeName: '简体中文', nameAr: 'الصينية (المبسطة)', nameEn: 'Chinese (Simplified)', dir: 'ltr', popular: true, speechCode: 'zh-CN' },
  { code: 'zh-TW', nativeName: '繁體中文', nameAr: 'الصينية (التقليدية)', nameEn: 'Chinese (Traditional)', dir: 'ltr', speechCode: 'zh-TW' },
  { code: 'ja', nativeName: '日本語', nameAr: 'اليابانية', nameEn: 'Japanese', dir: 'ltr', popular: true, speechCode: 'ja-JP' },
  { code: 'ko', nativeName: '한국어', nameAr: 'الكورية', nameEn: 'Korean', dir: 'ltr', popular: true, speechCode: 'ko-KR' },
  { code: 'hi', nativeName: 'हिन्दी', nameAr: 'الهندية', nameEn: 'Hindi', dir: 'ltr', popular: true, speechCode: 'hi-IN' },
  { code: 'ur', nativeName: 'اردو', nameAr: 'الأردية', nameEn: 'Urdu', dir: 'rtl', popular: true, speechCode: 'ur-PK' },
  { code: 'fa', nativeName: 'فارسی', nameAr: 'الفارسية', nameEn: 'Persian', dir: 'rtl', popular: true, speechCode: 'fa-IR' },
  { code: 'pt', nativeName: 'Português', nameAr: 'البرتغالية', nameEn: 'Portuguese', dir: 'ltr', popular: true, speechCode: 'pt-BR' },
  { code: 'it', nativeName: 'Italiano', nameAr: 'الإيطالية', nameEn: 'Italian', dir: 'ltr', popular: true, speechCode: 'it-IT' },
  { code: 'id', nativeName: 'Bahasa Indonesia', nameAr: 'الإندونيسية', nameEn: 'Indonesian', dir: 'ltr', popular: true, speechCode: 'id-ID' },
  { code: 'ms', nativeName: 'Bahasa Melayu', nameAr: 'الملايوية', nameEn: 'Malay', dir: 'ltr', speechCode: 'ms-MY' },
  { code: 'bn', nativeName: 'বাংলা', nameAr: 'البنغالية', nameEn: 'Bengali', dir: 'ltr', popular: true, speechCode: 'bn-BD' },
  { code: 'sw', nativeName: 'Kiswahili', nameAr: 'السواحيلية', nameEn: 'Swahili', dir: 'ltr', popular: true, speechCode: 'sw-KE' },

  // All Remaining World Languages (Alphabetical by English name)
  { code: 'ab', nativeName: 'Аҧсуа', nameAr: 'الأبخازية', nameEn: 'Abkhaz', dir: 'ltr' },
  { code: 'ace', nativeName: 'Acèh', nameAr: 'الآتشيهية', nameEn: 'Acehnese', dir: 'ltr' },
  { code: 'ach', nativeName: 'Lwo', nameAr: 'الأتشولية', nameEn: 'Acholi', dir: 'ltr' },
  { code: 'aa', nativeName: 'Afar', nameAr: 'العفارية', nameEn: 'Afar', dir: 'ltr' },
  { code: 'af', nativeName: 'Afrikaans', nameAr: 'الأفريقانية', nameEn: 'Afrikaans', dir: 'ltr' },
  { code: 'ak', nativeName: 'Akan', nameAr: 'الأكانية', nameEn: 'Akan (Twi)', dir: 'ltr' },
  { code: 'sq', nativeName: 'Shqip', nameAr: 'الألبانية', nameEn: 'Albanian', dir: 'ltr' },
  { code: 'alz', nativeName: 'Alur', nameAr: 'الألورية', nameEn: 'Alur', dir: 'ltr' },
  { code: 'am', nativeName: 'አማርኛ', nameAr: 'الأمهرية', nameEn: 'Amharic', dir: 'ltr' },
  { code: 'hy', nativeName: 'Հայերեն', nameAr: 'الأرمنية', nameEn: 'Armenian', dir: 'ltr' },
  { code: 'as', nativeName: 'অসমীয়া', nameAr: 'الأسامية', nameEn: 'Assamese', dir: 'ltr' },
  { code: 'av', nativeName: 'Авар', nameAr: 'الأوارية', nameEn: 'Avar', dir: 'ltr' },
  { code: 'awa', nativeName: 'अवधी', nameAr: 'الأوادية', nameEn: 'Awadhi', dir: 'ltr' },
  { code: 'ay', nativeName: 'Aymar aru', nameAr: 'الأيمارا', nameEn: 'Aymara', dir: 'ltr' },
  { code: 'az', nativeName: 'Azərbaycan', nameAr: 'الأذربيجانية', nameEn: 'Azerbaijani', dir: 'ltr' },
  { code: 'ban', nativeName: 'Basa Bali', nameAr: 'البالية', nameEn: 'Balinese', dir: 'ltr' },
  { code: 'bm', nativeName: 'Bamanankan', nameAr: 'البمبارا', nameEn: 'Bambara', dir: 'ltr' },
  { code: 'ba', nativeName: 'Башҡорт', nameAr: 'الباشكيرية', nameEn: 'Bashkir', dir: 'ltr' },
  { code: 'eu', nativeName: 'Euskara', nameAr: 'الباسكية', nameEn: 'Basque', dir: 'ltr' },
  { code: 'btx', nativeName: 'Batak Karo', nameAr: 'الباتاك كارو', nameEn: 'Batak Karo', dir: 'ltr' },
  { code: 'bts', nativeName: 'Batak Simalungun', nameAr: 'الباتاك سيمالونغون', nameEn: 'Batak Simalungun', dir: 'ltr' },
  { code: 'bbc', nativeName: 'Batak Toba', nameAr: 'الباتاك توبا', nameEn: 'Batak Toba', dir: 'ltr' },
  { code: 'be', nativeName: 'Беларуская', nameAr: 'البيلاروسية', nameEn: 'Belarusian', dir: 'ltr' },
  { code: 'bem', nativeName: 'Ichibemba', nameAr: 'البيمبا', nameEn: 'Bemba', dir: 'ltr' },
  { code: 'bew', nativeName: 'Betawi', nameAr: 'البتاوية', nameEn: 'Betawi', dir: 'ltr' },
  { code: 'bho', nativeName: 'भोजपुरी', nameAr: 'البوجبورية', nameEn: 'Bhojpuri', dir: 'ltr' },
  { code: 'bik', nativeName: 'Bikol', nameAr: 'البيكولية', nameEn: 'Bikol', dir: 'ltr' },
  { code: 'bs', nativeName: 'Bosanski', nameAr: 'البوسنية', nameEn: 'Bosnian', dir: 'ltr' },
  { code: 'br', nativeName: 'Brezhoneg', nameAr: 'البريتونية', nameEn: 'Breton', dir: 'ltr' },
  { code: 'bg', nativeName: 'Български', nameAr: 'البلغارية', nameEn: 'Bulgarian', dir: 'ltr' },
  { code: 'bua', nativeName: 'Буряад', nameAr: 'البورياتية', nameEn: 'Buryat', dir: 'ltr' },
  { code: 'yue', nativeName: '粵語', nameAr: 'الكانتونية', nameEn: 'Cantonese', dir: 'ltr' },
  { code: 'ca', nativeName: 'Català', nameAr: 'الكاتالانية', nameEn: 'Catalan', dir: 'ltr' },
  { code: 'ceb', nativeName: 'Cebuano', nameAr: 'السيبيوانية', nameEn: 'Cebuano', dir: 'ltr' },
  { code: 'ch', nativeName: 'Chamoru', nameAr: 'التشامورو', nameEn: 'Chamorro', dir: 'ltr' },
  { code: 'ce', nativeName: 'Нохчийн', nameAr: 'الشيشانية', nameEn: 'Chechen', dir: 'ltr' },
  { code: 'ny', nativeName: 'Chichewa', nameAr: 'الشيشيوا', nameEn: 'Chichewa', dir: 'ltr' },
  { code: 'cv', nativeName: 'Чӑваш', nameAr: 'التشوفاشية', nameEn: 'Chuvash', dir: 'ltr' },
  { code: 'co', nativeName: 'Corsu', nameAr: 'الكورسيكية', nameEn: 'Corsican', dir: 'ltr' },
  { code: 'crh', nativeName: 'Qırımtatarca', nameAr: 'تتار القرم', nameEn: 'Crimean Tatar', dir: 'ltr' },
  { code: 'hr', nativeName: 'Hrvatski', nameAr: 'الكرواتية', nameEn: 'Croatian', dir: 'ltr' },
  { code: 'cs', nativeName: 'Čeština', nameAr: 'التشيكية', nameEn: 'Czech', dir: 'ltr' },
  { code: 'da', nativeName: 'Dansk', nameAr: 'الدنماركية', nameEn: 'Danish', dir: 'ltr' },
  { code: 'prs', nativeName: 'دری', nameAr: 'الدرية', nameEn: 'Dari', dir: 'rtl' },
  { code: 'dv', nativeName: 'ދިވެހި', nameAr: 'الديفهية (المالديف)', nameEn: 'Dhivehi', dir: 'rtl' },
  { code: 'din', nativeName: 'Thuɔŋjäŋ', nameAr: 'الدينكا', nameEn: 'Dinka', dir: 'ltr' },
  { code: 'doi', nativeName: 'डोगरी', nameAr: 'الدوغرية', nameEn: 'Dogri', dir: 'ltr' },
  { code: 'nl', nativeName: 'Nederlands', nameAr: 'الهولندية', nameEn: 'Dutch', dir: 'ltr', speechCode: 'nl-NL' },
  { code: 'dz', nativeName: 'རྫོང་ཁ', nameAr: 'الدزونكا (بوتان)', nameEn: 'Dzongkha', dir: 'ltr' },
  { code: 'eo', nativeName: 'Esperanto', nameAr: 'الإسبرانتو', nameEn: 'Esperanto', dir: 'ltr' },
  { code: 'et', nativeName: 'Eesti', nameAr: 'الإستونية', nameEn: 'Estonian', dir: 'ltr' },
  { code: 'ee', nativeName: 'Eʋegbe', nameAr: 'الإيوية', nameEn: 'Ewe', dir: 'ltr' },
  { code: 'fo', nativeName: 'Føroyskt', nameAr: 'الفاروية', nameEn: 'Faroese', dir: 'ltr' },
  { code: 'fj', nativeName: 'Vosa Vakaviti', nameAr: 'الفيجية', nameEn: 'Fijian', dir: 'ltr' },
  { code: 'tl', nativeName: 'Filipino', nameAr: 'الفلبينية (تاغالوغ)', nameEn: 'Filipino (Tagalog)', dir: 'ltr' },
  { code: 'fi', nativeName: 'Suomi', nameAr: 'الفنلندية', nameEn: 'Finnish', dir: 'ltr' },
  { code: 'fon', nativeName: 'Fɔngbe', nameAr: 'الفونية', nameEn: 'Fon', dir: 'ltr' },
  { code: 'fy', nativeName: 'Frysk', nameAr: 'الفريزية', nameEn: 'Frisian', dir: 'ltr' },
  { code: 'fur', nativeName: 'Furlan', nameAr: 'الفريولية', nameEn: 'Friulian', dir: 'ltr' },
  { code: 'ff', nativeName: 'Fulfulde', nameAr: 'الفولانية', nameEn: 'Fulani', dir: 'ltr' },
  { code: 'gaa', nativeName: 'Ga', nameAr: 'الغا', nameEn: 'Ga', dir: 'ltr' },
  { code: 'gl', nativeName: 'Galego', nameAr: 'الجاليكية', nameEn: 'Galician', dir: 'ltr' },
  { code: 'ka', nativeName: 'ქართული', nameAr: 'الجورجية', nameEn: 'Georgian', dir: 'ltr' },
  { code: 'el', nativeName: 'Ελληνικά', nameAr: 'اليونانية', nameEn: 'Greek', dir: 'ltr' },
  { code: 'gn', nativeName: "Avañe'ẽ", nameAr: 'الغوارانية', nameEn: 'Guarani', dir: 'ltr' },
  { code: 'gu', nativeName: 'ગુજરાતી', nameAr: 'الغوجاراتية', nameEn: 'Gujarati', dir: 'ltr' },
  { code: 'ht', nativeName: 'Kreyòl ayisyen', nameAr: 'الكريولية الهايتية', nameEn: 'Haitian Creole', dir: 'ltr' },
  { code: 'cnh', nativeName: 'Hakha Chin', nameAr: 'الهاكا تشين', nameEn: 'Hakha Chin', dir: 'ltr' },
  { code: 'ha', nativeName: 'Hausa', nameAr: 'الهوسا', nameEn: 'Hausa', dir: 'ltr' },
  { code: 'haw', nativeName: 'ʻŌlelo Hawaiʻi', nameAr: 'الهاوايية', nameEn: 'Hawaiian', dir: 'ltr' },
  { code: 'he', nativeName: 'עברית', nameAr: 'العبرية', nameEn: 'Hebrew', dir: 'rtl' },
  { code: 'hil', nativeName: 'Hiligaynon', nameAr: 'الهيليغاينون', nameEn: 'Hiligaynon', dir: 'ltr' },
  { code: 'hmn', nativeName: 'Hmoob', nameAr: 'الهمونغ', nameEn: 'Hmong', dir: 'ltr' },
  { code: 'hu', nativeName: 'Magyar', nameAr: 'المجرية', nameEn: 'Hungarian', dir: 'ltr' },
  { code: 'hrx', nativeName: 'Hunsrik', nameAr: 'الهونسريك', nameEn: 'Hunsrik', dir: 'ltr' },
  { code: 'iba', nativeName: 'Jaku Iban', nameAr: 'الإيبان', nameEn: 'Iban', dir: 'ltr' },
  { code: 'is', nativeName: 'Íslenska', nameAr: 'الآيسلندية', nameEn: 'Icelandic', dir: 'ltr' },
  { code: 'ig', nativeName: 'Igbo', nameAr: 'الإيغبو', nameEn: 'Igbo', dir: 'ltr' },
  { code: 'ilo', nativeName: 'Ilokano', nameAr: 'الإيلوكانو', nameEn: 'Ilocano', dir: 'ltr' },
  { code: 'ga', nativeName: 'Gaeilge', nameAr: 'الأيرلندية', nameEn: 'Irish', dir: 'ltr' },
  { code: 'jam', nativeName: 'Patois', nameAr: 'الباتوا الجامايكية', nameEn: 'Jamaican Patois', dir: 'ltr' },
  { code: 'jw', nativeName: 'Basa Jawa', nameAr: 'الجاوية', nameEn: 'Javanese', dir: 'ltr' },
  { code: 'kac', nativeName: 'Jingpho', nameAr: 'الكاتشين', nameEn: 'Jingpo', dir: 'ltr' },
  { code: 'kl', nativeName: 'Kalaallisut', nameAr: 'الغرينلاندية', nameEn: 'Kalaallisut', dir: 'ltr' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', nameAr: 'الكانادا', nameEn: 'Kannada', dir: 'ltr' },
  { code: 'pam', nativeName: 'Kapampangan', nameAr: 'الكابامبانغان', nameEn: 'Kapampangan', dir: 'ltr' },
  { code: 'kk', nativeName: 'Қазақша', nameAr: 'الكازاخية', nameEn: 'Kazakh', dir: 'ltr' },
  { code: 'kha', nativeName: 'Khasi', nameAr: 'الخاسية', nameEn: 'Khasi', dir: 'ltr' },
  { code: 'km', nativeName: 'ភាសាខ្មែរ', nameAr: 'الخميرية', nameEn: 'Khmer', dir: 'ltr' },
  { code: 'rw', nativeName: 'Kinyarwanda', nameAr: 'الكينيارواندا', nameEn: 'Kinyarwanda', dir: 'ltr' },
  { code: 'ktu', nativeName: 'Kituba', nameAr: 'الكيتوبا', nameEn: 'Kituba', dir: 'ltr' },
  { code: 'kok', nativeName: 'कोंकणी', nameAr: 'الكونكانية', nameEn: 'Konkani', dir: 'ltr' },
  { code: 'kri', nativeName: 'Krio', nameAr: 'الكريو', nameEn: 'Krio', dir: 'ltr' },
  { code: 'ku', nativeName: 'Kurmancî', nameAr: 'الكردية (الكرمانجية)', nameEn: 'Kurdish (Kurmanji)', dir: 'ltr' },
  { code: 'ckb', nativeName: 'کوردیی ناوەندی', nameAr: 'الكردية (السورانية)', nameEn: 'Kurdish (Sorani)', dir: 'rtl' },
  { code: 'ky', nativeName: 'Кыргызча', nameAr: 'القيرغيزية', nameEn: 'Kyrgyz', dir: 'ltr' },
  { code: 'lo', nativeName: 'ລາວ', nameAr: 'اللاوية', nameEn: 'Lao', dir: 'ltr' },
  { code: 'la', nativeName: 'Latina', nameAr: 'اللاتينية', nameEn: 'Latin', dir: 'ltr' },
  { code: 'lv', nativeName: 'Latviešu', nameAr: 'اللاتفية', nameEn: 'Latvian', dir: 'ltr' },
  { code: 'lij', nativeName: 'Ligure', nameAr: 'الليغورية', nameEn: 'Ligurian', dir: 'ltr' },
  { code: 'li', nativeName: 'Lèmburgs', nameAr: 'الليمبورغية', nameEn: 'Limburgish', dir: 'ltr' },
  { code: 'ln', nativeName: 'Lingála', nameAr: 'اللينغالا', nameEn: 'Lingala', dir: 'ltr' },
  { code: 'lt', nativeName: 'Lietuvių', nameAr: 'الليتوانية', nameEn: 'Lithuanian', dir: 'ltr' },
  { code: 'lg', nativeName: 'Luganda', nameAr: 'اللوغندية', nameEn: 'Luganda', dir: 'ltr' },
  { code: 'lb', nativeName: 'Lëtzebuergesch', nameAr: 'اللوكسمبورغية', nameEn: 'Luxembourgish', dir: 'ltr' },
  { code: 'mk', nativeName: 'Македонски', nameAr: 'المقدونية', nameEn: 'Macedonian', dir: 'ltr' },
  { code: 'mai', nativeName: 'मैथिली', nameAr: 'المايثيلية', nameEn: 'Maithili', dir: 'ltr' },
  { code: 'mg', nativeName: 'Malagasy', nameAr: 'الملغاشية', nameEn: 'Malagasy', dir: 'ltr' },
  { code: 'ml', nativeName: 'മലയാളം', nameAr: 'المالايالامية', nameEn: 'Malayalam', dir: 'ltr' },
  { code: 'mt', nativeName: 'Malti', nameAr: 'المالطية', nameEn: 'Maltese', dir: 'ltr' },
  { code: 'mi', nativeName: 'Te Reo Māori', nameAr: 'الماورية', nameEn: 'Maori', dir: 'ltr' },
  { code: 'mr', nativeName: 'मराठी', nameAr: 'الماراثية', nameEn: 'Marathi', dir: 'ltr' },
  { code: 'min', nativeName: 'Baso Minang', nameAr: 'المينانغكاباو', nameEn: 'Minang', dir: 'ltr' },
  { code: 'lus', nativeName: 'Mizo ṭawng', nameAr: 'الميزو', nameEn: 'Mizo', dir: 'ltr' },
  { code: 'mn', nativeName: 'Монгол', nameAr: 'المنغولية', nameEn: 'Mongolian', dir: 'ltr' },
  { code: 'my', nativeName: 'မြန်မာဘာသာ', nameAr: 'البورمية', nameEn: 'Myanmar (Burmese)', dir: 'ltr' },
  { code: 'ne', nativeName: 'नेपाली', nameAr: 'النيبالية', nameEn: 'Nepali', dir: 'ltr' },
  { code: 'no', nativeName: 'Norsk', nameAr: 'النرويجية', nameEn: 'Norwegian', dir: 'ltr' },
  { code: 'nus', nativeName: 'Thok Naath', nameAr: 'النويرية', nameEn: 'Nuer', dir: 'ltr' },
  { code: 'oc', nativeName: 'Occitan', nameAr: 'الأوكسيتانية', nameEn: 'Occitan', dir: 'ltr' },
  { code: 'or', nativeName: 'ଓଡ଼ିଆ', nameAr: 'الأوديا (الأوريا)', nameEn: 'Odia (Oriya)', dir: 'ltr' },
  { code: 'om', nativeName: 'Afaan Oromoo', nameAr: 'الأورومية', nameEn: 'Oromo', dir: 'ltr' },
  { code: 'pag', nativeName: 'Pangasinan', nameAr: 'البانغاسينان', nameEn: 'Pangasinan', dir: 'ltr' },
  { code: 'pap', nativeName: 'Papiamentu', nameAr: 'البابيامينتو', nameEn: 'Papiamento', dir: 'ltr' },
  { code: 'ps', nativeName: 'پښتو', nameAr: 'البشتونية', nameEn: 'Pashto', dir: 'rtl' },
  { code: 'pl', nativeName: 'Polski', nameAr: 'البولندية', nameEn: 'Polish', dir: 'ltr', speechCode: 'pl-PL' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', nameAr: 'البنجابية', nameEn: 'Punjabi', dir: 'ltr' },
  { code: 'qu', nativeName: 'Runasimi', nameAr: 'الكيتشوا', nameEn: 'Quechua', dir: 'ltr' },
  { code: 'ro', nativeName: 'Română', nameAr: 'الرومانية', nameEn: 'Romanian', dir: 'ltr' },
  { code: 'rn', nativeName: 'Kirundi', nameAr: 'الروندية', nameEn: 'Rundi', dir: 'ltr' },
  { code: 'sm', nativeName: 'Gagana Sāmoa', nameAr: 'الساموية', nameEn: 'Samoan', dir: 'ltr' },
  { code: 'sg', nativeName: 'Sängö', nameAr: 'السانغو', nameEn: 'Sango', dir: 'ltr' },
  { code: 'sa', nativeName: 'संस्कृतम्', nameAr: 'السنسكريتية', nameEn: 'Sanskrit', dir: 'ltr' },
  { code: 'gd', nativeName: 'Gàidhlig', nameAr: 'الغيلية الإسكتلندية', nameEn: 'Scottish Gaelic', dir: 'ltr' },
  { code: 'sr', nativeName: 'Српски', nameAr: 'الصربية', nameEn: 'Serbian', dir: 'ltr' },
  { code: 'st', nativeName: 'Sesotho', nameAr: 'السوتية', nameEn: 'Sesotho', dir: 'ltr' },
  { code: 'shn', nativeName: 'ၽႃႇသႃႇတႆး', nameAr: 'الشان', nameEn: 'Shan', dir: 'ltr' },
  { code: 'sn', nativeName: 'ChiShona', nameAr: 'الشونا', nameEn: 'Shona', dir: 'ltr' },
  { code: 'sd', nativeName: 'سنڌي', nameAr: 'السندية', nameEn: 'Sindhi', dir: 'rtl' },
  { code: 'si', nativeName: 'සිංහල', nameAr: 'السنهالية', nameEn: 'Sinhala', dir: 'ltr' },
  { code: 'sk', nativeName: 'Slovenčina', nameAr: 'السلوفاكية', nameEn: 'Slovak', dir: 'ltr' },
  { code: 'sl', nativeName: 'Slovenščina', nameAr: 'السلوفينية', nameEn: 'Slovenian', dir: 'ltr' },
  { code: 'so', nativeName: 'Soomaali', nameAr: 'الصومالية', nameEn: 'Somali', dir: 'ltr' },
  { code: 'su', nativeName: 'Basa Sunda', nameAr: 'السوندية', nameEn: 'Sundanese', dir: 'ltr' },
  { code: 'sv', nativeName: 'Svenska', nameAr: 'السويدية', nameEn: 'Swedish', dir: 'ltr', speechCode: 'sv-SE' },
  { code: 'tg', nativeName: 'Тоҷикӣ', nameAr: 'الطاجيكية', nameEn: 'Tajik', dir: 'ltr' },
  { code: 'tzm', nativeName: 'Tamaziɣt', nameAr: 'الأمازيغية', nameEn: 'Tamazight', dir: 'ltr' },
  { code: 'ta', nativeName: 'தமிழ்', nameAr: 'التاميلية', nameEn: 'Tamil', dir: 'ltr' },
  { code: 'tt', nativeName: 'Татарча', nameAr: 'التترية', nameEn: 'Tatar', dir: 'ltr' },
  { code: 'te', nativeName: 'తెలుగు', nameAr: 'التيلجو', nameEn: 'Telugu', dir: 'ltr' },
  { code: 'th', nativeName: 'ไทย', nameAr: 'التايلاندية', nameEn: 'Thai', dir: 'ltr', speechCode: 'th-TH' },
  { code: 'bo', nativeName: 'བོད་ཡིག', nameAr: 'التبتية', nameEn: 'Tibetan', dir: 'ltr' },
  { code: 'ti', nativeName: 'ትግርኛ', nameAr: 'التغرينية', nameEn: 'Tigrinya', dir: 'ltr' },
  { code: 'to', nativeName: 'Faka-Tonga', nameAr: 'التونغية', nameEn: 'Tongan', dir: 'ltr' },
  { code: 'ts', nativeName: 'Xitsonga', nameAr: 'التسونغا', nameEn: 'Tsonga', dir: 'ltr' },
  { code: 'tn', nativeName: 'Setswana', nameAr: 'التسوانية', nameEn: 'Tswana', dir: 'ltr' },
  { code: 'tk', nativeName: 'Türkmençe', nameAr: 'التركمانية', nameEn: 'Turkmen', dir: 'ltr' },
  { code: 'uk', nativeName: 'Українська', nameAr: 'الأوكرانية', nameEn: 'Ukrainian', dir: 'ltr', speechCode: 'uk-UA' },
  { code: 'ug', nativeName: 'ئۇيغۇرچە', nameAr: 'الأويغورية', nameEn: 'Uyghur', dir: 'rtl' },
  { code: 'uz', nativeName: "Oʻzbekcha", nameAr: 'الأوزبكية', nameEn: 'Uzbek', dir: 'ltr' },
  { code: 'vi', nativeName: 'Tiếng Việt', nameAr: 'الفيتنامية', nameEn: 'Vietnamese', dir: 'ltr', speechCode: 'vi-VN' },
  { code: 'cy', nativeName: 'Cymraeg', nameAr: 'الويلزية', nameEn: 'Welsh', dir: 'ltr' },
  { code: 'wo', nativeName: 'Wolof', nameAr: 'الولوفية', nameEn: 'Wolof', dir: 'ltr' },
  { code: 'xh', nativeName: 'isiXhosa', nameAr: 'الكوسا', nameEn: 'Xhosa', dir: 'ltr' },
  { code: 'yi', nativeName: 'ייִדיש', nameAr: 'اليديشية', nameEn: 'Yiddish', dir: 'rtl' },
  { code: 'yo', nativeName: 'Yorùbá', nameAr: 'اليوروبا', nameEn: 'Yoruba', dir: 'ltr' },
  { code: 'zu', nativeName: 'isiZulu', nameAr: 'الزولو', nameEn: 'Zulu', dir: 'ltr' },
];

export const POPULAR_WORLD_LANGUAGES = WORLD_LANGUAGES.filter((l) => l.popular);

export function findWorldLanguage(code?: string): WorldLanguage {
  if (!code) return WORLD_LANGUAGES[0];
  const norm = code.trim().toLowerCase();
  return (
    WORLD_LANGUAGES.find((l) => l.code.toLowerCase() === norm) ||
    WORLD_LANGUAGES.find((l) => l.code.toLowerCase().split('-')[0] === norm.split('-')[0]) ||
    WORLD_LANGUAGES[0]
  );
}

export function searchWorldLanguages(query: string): WorldLanguage[] {
  const q = query.trim().toLowerCase();
  if (!q) return WORLD_LANGUAGES;
  return WORLD_LANGUAGES.filter(
    (l) =>
      l.nativeName.toLowerCase().includes(q) ||
      l.nameAr.toLowerCase().includes(q) ||
      l.nameEn.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q)
  );
}
