import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Flame,
  HeartHandshake,
  HelpCircle,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

export type SuggestionCategoryId =
  | 'literary'
  | 'social'
  | 'motivational'
  | 'inquisitive';

interface SuggestionCategoryMeta {
  id: SuggestionCategoryId;
  label: string;
  accent: string;
}

const CATEGORIES: SuggestionCategoryMeta[] = [
  { id: 'literary', label: 'أدبية', accent: 'text-amber-300' },
  { id: 'social', label: 'اجتماعية', accent: 'text-cyan-300' },
  { id: 'motivational', label: 'تحفيزية', accent: 'text-emerald-300' },
  { id: 'inquisitive', label: 'تساؤلية', accent: 'text-purple-300' },
];

const POST_SUGGESTIONS: Record<SuggestionCategoryId, string[]> = {
  literary: [
    '«بعض الكلمات لا تُقرأ بالعين، بل تُعاش كأنها نافذة تطل على عالمٍ لم نزره بعد.» — مقطع أعجبني من قراءاتي اليوم 📖✨',
    'أنهيت لتوي فصلاً مذهلاً في الرواية؛ لحظة تحوّل البطل جعلتني أعيد قراءة الصفحة ثلاث مرات من شدة جمال السرد! 🪶🌟',
    'في الخيال الأدبي، لا تموت المدن المفقودة ما دام هناك قارئ يتذكر شوارعها وأبطالها. ما أكثر عالم روائي علق في ذاكرتك؟ 🌌📚',
    'بين سطور الليل الهادئ، تبدأ أجمل الحكايات حين يقرر الكاتب أن يكتب ما عجز عن قوله بصوتٍ مرتفع. ✒️🌙',
    'الرواية الجيدة لا تعطيك إجابات جاهزة، بل تزرع في قلبك دهشة تجعلك تنظر إلى الحياة بعين جديدة. 💫📖',
    'أحياناً نبحث عن أنفسنا في وجوه العابرين، فنجدها مختبئة بين صفحات كتاب قديم أو سطرٍ لم نلتفت إليه من قبل. 📜✨',
    'ما أجمل تلك الفصول التي تتركك في منتصف الطريق بين الحلم والواقع، تتأمل كيف استطاعت حروف معدودة أن تبني كوناً كاملاً! 🌠🪶',
    'الكتابة ليست ترفاً لغوياً، بل هي مصباح نرفعه في عتمة النسيان كي تبقى التجارب الإنسانية حية ومضيئة للأجيال. 🕯️📚',
    'في كل شخصية روائية حقيقية جزءٌ من ضعفنا وقوتنا، ولهذا نشعر أننا نودّع صديقاً قديماً عندما نصل إلى الصفحة الأخيرة. 🤍📖',
    'الهدوء هو الورشة السرية لكل كاتب؛ فيه تتجمع الأفكار المتناثرة لتتحول إلى لوحة سردية نابضة بالحياة. ☕✒️',
    'حين يتقن الكاتب وصف المشاعر الصامتة، يتحول القارئ من مجرد مشاهد إلى شريك كامل في الحدث والمصير. 🌟📜',
    'أجمل النهايات ليست التي تغلق كل الأبواب، بل التي تترك نافذة صغيرة مفتوحة للخيال كي يكمل الرحلة بطريقته. 🚪✨',
    'كل مكتبة شخصية هي سيرة ذاتية صامتة لصاحبها؛ تخبرك عناوينها بما أحبه وبما حلم به في لياليه الطويلة. 🏛️📚',
    'السرد الصادق لا يحتاج إلى زخرفة مبالغ فيها؛ يكفي مشهد واحد دافئ ليصل مباشرة إلى قلب القارئ. 💎📖',
    'اليوم أبدأ مسودة فصل جديد أجمع فيه بين الغموض الكوني وحوار الأرواح الباحثة عن الحقيقة. ترقبوه قريباً! 🚀✒️',
  ],
  social: [
    'أسعد الله أوقاتكم بكل خير يا أصدقاء منصة عاصم! يسعدني التعرف على أذواقكم في الكتب والروايات والمواضيع التي تفضلونها 🌹🤝',
    'الكلمة الطيبة والتشجيع الصادق قد يصنعان يوم إنسان كامل؛ شاركوني لحظة جميلة أسعدتكم هذا الأسبوع 💬🤍',
    'أهلاً بكل الأعضاء الجدد المنضمين إلينا حديثاً! نتمنى لكم رحلة ممتعة مليئة بالإبداع والصداقات الجميلة ✨🌟',
    'أجمل ما في القراءة الجماعية هو تبادل الآراء حول الشخصيات والنهايات المختلفة مع قراء يشاركونك الشغف نفسه ☕📚',
    'شكراً من القلب لكل من يترك تعليقاً إيجابياً أو يدعم كاتباً صاعداً بكلمة تشجيع صادقة 🙏❤️',
    'مساؤكم سعادة وراحة بال جميعاً! أخبروني ما أجمل خبر سمعتموه اليوم أو إنجاز صغير تفخرون به 🌸✨',
    'وجود أصدقاء يشاركونك نفس الشغف بالثقافة والمعرفة يجعل الوقت أجمل وأغنى بكثير. ممتن لوجودكم هنا 🤝🌟',
    'دعوة للتفاعل: اكتبوا لنا اسم بلدكم أو مدينتكم مع وصف بكلمتين لأجوائها اليوم! 🌍💬',
    'تذكير لطيف للجميع: لا تبخل بابتسامة أو كلمة تقدير لمن يبذل جهداً لإسعاد المجتمع بمحتوى مفيد 🌷🤍',
    'من أجمل العادات أن نهدي بعضنا اقتراحات كتب أو مقاطع صوتية ملهمة في نهاية كل أسبوع 🎁📖',
    'أحب أن أسمع قصص تعارفكم وصداقاتكم التي بدأت بسبب نقاش حول رواية أو منشور مشترك هنا! ✨☕',
    'صباح الخير لعائلة المنصة الرائعة! أتمنى لكم يوماً خفيفاً مليئاً بالإلهام والتوفيق في كل خطوة ☀️🌹',
    'عندما نتشارك الأفكار باحترام وودّ، نرتقي بذائقتنا جميعاً ونصنع مساحة دافئة يفخر بها كل عضو 🏛️🤝',
    'أرسل تحية خاصة لكل شخص يقرأ هذا المنشور الآن — أتمنى أن يرزقك الله طمأنينة تملأ قلبك 🤍🌙',
    'من يريد تكوين مجموعة نقاش أسبوعية لقراءة رواية جديدة من مكتبة المنصة؟ ارفع يدك في التعليقات! 📚🙋',
  ],
  motivational: [
    'لا تنتظر اللحظة المثالية لتبدأ مشروعك أو كتابك الأول؛ ابدأ بالخطوة الصغيرة اليوم، فالمثابرة تصنع المستحيل! 🚀🔥',
    'كل كاتب كبير كان يوماً ما متردداً أمام صفحة بيضاء، وكل قمة عظيمة بدأت بقرار شجاع بالمضي قدماً 💡💪',
    'استثمر كل يوم ولو بعشرين دقيقة في القراءة والتعلّم؛ ستندهش بعد عام من حجم التغيير في فكرك وأسلوبك 🌱✨',
    'التحديات ليست جداراً لإيقافك، بل اختبار لمدى إيمانك بحلمك. واصل السير بثقة وازدهار 🏆🌟',
    'اجعل شغفك بوصلتك، ولا تقارن بدايتك بمواسم حصاد الآخرين؛ لكل رحلة توقيتها المزدهر ☀️🎯',
    'الأفكار العظيمة لا تكتمل بالتفكير فقط، بل بالتنفيذ المستمر حتى لو كانت النتائج الأولى بسيطة 📈🛠️',
    'تعلّم أن تحتفي بكل تقدم صغير تحققه؛ صفحة مكتوبة اليوم خير من ألف فكرة مؤجلة في الذاكرة ✍️💎',
    'ثق بأن الجهد الصامت الذي تبذله الآن سيتحدث عنك بصوتٍ عالٍ في المستقبل القريب 🌟🔥',
    'الفشل الحقيقي ليس السقوط، بل التوقف عن المحاولة عندما تكون على بُعد خطوات قليلة من النجاح 💪🚀',
    'رتّب أولوياتك كل صباح، وامنح حلمك ساعةً واحدةً خالصةً من التركيز العميق دون تشتيت ⏰🎯',
    'العقول الكبيرة تبني من الصعوبات سلالم تصعد بها إلى مستوى جديد من الوعي والقوة 🧠⚡',
    'لا تسمح لشكوك الأمس أن تسرق منك حماسة اليوم؛ كل شروق هو فرصة نظيفة لبداية أعظم 🌅✨',
    'حين تتعب، خذ استراحة قصيرة لتستعيد أنفاسك، ثم عد بقلبٍ أشد إصراراً ورؤيةٍ أوضح 🌿🏆',
    'الأثر الجميل الذي تتركه في عقول الناس بأخلاقك وإبداعك يبقى أطول مما تتصور 🌟🕊️',
    'اسأل نفسك اليوم: ما الخطوة الواحدة التي لو فعلتها الآن ستجعل نسخة الغد مني ممتنة لي؟ 💡🚀',
  ],
  inquisitive: [
    'سؤال للنقاش: لو أتيحت لك فرصة العيش داخل رواية لمدة أسبوع واحد، أي عالم خيالي ستختار ولماذا؟ 🤔🔮',
    'ما الرواية أو الكتاب الذي غيّر طريقة تفكيرك تماماً وتنصح الجميع بقراءته ولو لمرة واحدة في الحياة؟ 📖❓',
    'عندما تبدؤون قراءة قصة جديدة، هل تفضلون البدايات الهادئة المتدرجة أم الأحداث المشوّقة من السطر الأول؟ 💬✨',
    'برأيكم: ما العنصر الأهم الذي يجعل الرواية خالدة في الذاكرة — عمق الشخصيات، أم قوة الحبكة، أم جمال الأسلوب؟ 🧐✍️',
    'كيف تحافظون على عادة القراءة اليومية وسط انشغالات العمل والدراسة؟ شاركونا أفضل طرقكم وتجاربكم ⏳📚',
    'إذا قررت كتابة روايتك الخاصة اليوم، فهل ستختار عالم الفانتازيا والفضاء، أم الدراما الواقعية، أم الغموض والتحقيق؟ 🚀🔍',
    'هل تفضلون قراءة الكتب الورقية التي تفوح برائحة الورق أم القراءة الرقمية السريعة على الهاتف؟ ولماذا؟ 📱📖',
    'ما أكثر حكمة أو اقتباس حفظته عن ظهر قلب وما زال يؤثر في قراراتك اليومية حتى الآن؟ 💎💭',
    'برأيكم، هل الفيلم المقتبس عن رواية ينجح غالباً في نقل مشاعر الكتاب، أم يظل الخيال القرائي أقوى دائماً؟ 🎬📚',
    'لو أُعطيت ساعة كاملة للجلوس مع كاتب راحل أو معاصر، من ستختار وما أول سؤال ستطرحه عليه؟ ☕🖋️',
    'ما العادة الصباحية أو المسائية التي تشعرون أنها تضاعف تركيزكم وإنتاجيتكم خلال اليوم؟ ☀️⚡',
    'هل سبق أن بكيت أو ضحكت بصوت عالٍ أثناء قراءة مشهد من رواية؟ شاركونا الموقف دون حرق الأحداث! 😄📖',
    'برأيكم ما المهارة الأهم التي يجب على كل شاب تعلمها في هذا العصر الرقمي السريع؟ 🌐💡',
    'عند سماع مقطع صوتي أو بودكاست ملهم، ما الموضوعات التي تجذبكم للاستماع حتى النهاية؟ 🎧❓',
    'لو كان بإمكانك إضافة ميزة جديدة تحلم بها في عالم القراءة والتواصل هنا، فما هي؟ 🛠️✨',
  ],
};

const MESSAGE_SUGGESTIONS: Record<SuggestionCategoryId, string[]> = {
  literary: [
    'قرأت اليوم عبارة جميلة وتذكرتك: «تبقى الأرواح الصافية كالنجوم لا يطفئها مرور الزمن» ✨📖',
    'أرشح لك قراءة أحدث فصول الرواية في المنصة؛ أسلوب السرد فيها آسر ومليء بالتشويق 🌟🪶',
    'أعجبني جداً ذوقك الأدبي وطريقة تعبيرك، لديك حسّ كاتب مبدع بالفطرة! ✒️💫',
    'تخيّل لو نكتب معاً قصة قصيرة تكون بدايتها رسالة في زجاجة تطفو بين الكواكب 🌌📜',
    'هدوء المساء وكتاب شيّق وفنجان قهوة… وصفة مثالية لرحلة خيالية لا تُنسى ☕🌙',
    'أسلوبك في الحديث يشبه الصفحات الأولى من رواية دافئة لا يملّ القارئ من متابعتها 📖🤍',
    'مررتُ قبل قليل باقتباس عن الصداقة يقول: «بعض القلوب وطنٌ تأوي إليه الكلمات» — وأنت منهم ✨🕊️',
    'إذا كنت تبحث عن كتاب يأسر خيالك الليلة، أخبرني بمزاجك الحالي وسأقترح عليك الأنسب 📚🔮',
    'أحب كثيراً كيف تلتقط التفاصيل الصغيرة التي يغفل عنها الآخرون، تلك موهبة حقيقية 🌟✍️',
    'تمنيت لو كانت بعض اللحظات الجميلة بيننا فصلاً لا ينتهي في رواية خالدة 💫📜',
    'كل حرف صادق تكتبه يترك أثراً لطيفاً يدوم أطول من أي حديث عابر ✒️🌹',
    'جربت أن أقرأ الفصل الجديد بصوت هادئ وكانت التجربة سينمائية بكل معنى الكلمة 🎧📖',
    'أنت من الأشخاص الذين تتحول المحادثة معهم إلى مساحة أدبية مريحة ومليئة بالأفكار الجميلة ☕✨',
    'أرسلت لك هذا النص لأتمنى لك ليلة هادئة تحيط بها الأحلام الجميلة والسكينة 🌙🌟',
    'أحياناً تكفي جملة واحدة صادقة لتفتح أمامنا أفقاً جديداً من الأمل والخيال 💎🪶',
  ],
  social: [
    'السلام عليكم ورحمة الله وبركاته، أتمنى أن تكون بأتم الصحة والعافية، أحببت أن أطمئن عليك اليوم 🌹🤍',
    'أهلاً يا صديقي! اشتقنا لحديثك الجميل، كيف تسير أمورك هذا الأسبوع؟ 😊✨',
    'شكراً جزيلاً لك على وقتك ولطفك الدائم، أقدّر تواصلك الطيب كثيراً 🙏🌟',
    'هل أنت متاح لمكالمة صوتية قصيرة أو دردشة سريعة لنتبادل الأخبار والأفكار؟ 📞💬',
    'أتمنى لك يوماً مليئاً بالخير والسكينة واللحظات السعيدة مع من تحب 🌸☀️',
    'مرّ وقت منذ آخر حديث لنا، وأحببت أن أقول لك إن وجودك يضيف بهجة كبيرة للمكان 🌷🤝',
    'طمني عن صحتك وأهلك، أسأل الله أن يحفظكم جميعاً ويديم عليكم العافية 🤍🤲',
    'يسعد مساؤك بكل خير! أتمنى أن يكون يومك قد مرّ بسلاسة وبأخبار مفرحة 🌙✨',
    'لو احتجت أي مساعدة أو ترتيب في أي وقت، لا تتردد أبداً في إخباري فأنا في الخدمة 👍🌹',
    'سعيد جداً بالتعرف عليك والتواصل معك هنا، حديثك مريح وراقٍ للغاية 😊💫',
    'هل لديك خطط جميلة لعطلة نهاية الأسبوع؟ شاركني أفكارك ☕🌿',
    'أرسلت لك هذه الرسالة لأذكّرك بأنك شخص مقدّر ومحترم عند الجميع هنا 🌟🤍',
    'ألف مبروك لك! فرحت لك من قلبي وأتمنى لك المزيد من النجاحات المتواصلة 🎉💐',
    'حفظك الله في حلك وترحالك، وبارك لك في وقتك وجهدك وعملك 🙏✨',
    'متى ما سنحت لك الفرصة للرد خذ راحتك تماماً، أحببت فقط أن أترك لك تحية دافئة 🌸💬',
  ],
  motivational: [
    'أثق تماماً بقدراتك وإصرارك؛ الخطوة القادمة ستكون بداية نجاح رائع تستحقه بكل جدارة! 🚀💪',
    'لا تتوقف مهما بدت الطريق طويلة، فأنت أقرب إلى هدفك مما تتخيل — استمر بثقة! 🔥🌟',
    'أنت مصدر إلهام لمن حولك بهدوئك وعزيمتك، واصل إبداعك ولا تلتفت لأي إحباط ✨🏆',
    'يوم جديد يعني فرصة جديدة لتحقيق ما تطمح إليه، أتمنى لك التوفيق والازدهار في كل خطوة ☀️🎯',
    'تذكّر دائماً أن الإنجازات الكبيرة تبدأ بفكرة بسيطة وإرادة لا تستسلم 🌱💡',
    'تعب اليوم الذي تبذله بإخلاص سيتحول قريباً إلى فخر ونتائج تبهرك قبل أن تبهر غيرك 💎🚀',
    'خذ نفساً عميقاً ورتّب خطواتك؛ أنت قادر على تجاوز هذا التحدي كما تجاوزت غيره من قبل 💪🤍',
    'كل ساعة تقضيها في تطوير نفسك هي استثمار مضمون لن يخذلك أبداً 📚⚡',
    'لا تقلل من شأن خطواتك الصغيرة، فالأنهار العظيمة بدأت بقطرات متواصلة 🌊✨',
    'أنت تمتلك موهبة وحضوراً مميزاً — أظهر ثقتك وانطلق نحو أهدافك بشجاعة 🔥🎯',
    'حتى في الأيام المزدحمة، يكفي أن تنجز شيئاً واحداً مهماً لتنام راضياً عن نفسك 🌟🛌',
    'النجاح يحب الصبورين الذين يواصلون العمل في صمت حتى تفتح لهم الأبواب تباعاً 🗝️🏆',
    'أتمنى لك قوة في العزيمة وصفاءً في الذهن وبركةً في كل دقيقة من يومك ☀️🙏',
    'إذا تعثرت خطوة فليس معنى ذلك النهاية، بل هي درس يجعلك أكثر حكمة واستعداداً للانطلاق 🌱🚀',
    'واصل التقدم بطريقتك الخاصة وبإيقاعك الهادئ، فأنت تصنع فرقاً حقيقياً كل يوم ✨💫',
  ],
  inquisitive: [
    'كيف حالك اليوم؟ وما أكثر شيء أسعدك أو شغل تفكيرك مؤخراً؟ 😊💬',
    'ما رأيك في الفكرة التي طرحناها سابقاً؟ أحب كثيراً أن أسمع وجهة نظرك فيها 🤔✨',
    'هل قرأت شيئاً مميزاً هذا الأسبوع تنصحني بالاطلاع عليه؟ 📚❓',
    'أي وقت يناسبك أكثر لنتحدث ونتابع ترتيب تفاصيلنا معاً؟ ⏳🤝',
    'إذا أتيح لنا تطوير ميزة أو فكرة جديدة معاً، ما أول شيء تقترح البدء به؟ 💡🧐',
    'هل وصلك الملف أو الصورة بوضوح أم تحب أن أرسل لك نسخة أخرى؟ 🖼️✅',
    'برأيك ما أفضل طريقة لتنسيق هذا المشروع بحيث يخرج بأجمل صورة ممكنة؟ 🎨❓',
    'ما أخبارك اليوم؟ وهل انتهيت من المهمة التي كنت تعمل عليها بالأمس؟ 💼💬',
    'هل تفضل أن نناقش هذا الموضوع كتابةً أم في مكالمة صوتية سريعة؟ 📞✍️',
    'أخبرني بصدق: ما تقييمك للتجربة حتى الآن وما الذي تقترح تحسينه؟ 🌟🧐',
    'لو اخترنا موضوعاً شيقاً لحوارنا اليوم، ما المجال الذي تحب أن نتحدث فيه؟ 🔮💬',
    'هل جربت الأدوات الإبداعية الجديدة للصور والفيديو؟ أرني ما صممته إن أحببت! 🎬✨',
    'ما أكثر هدف تركز على إنجازه خلال هذا الشهر؟ أحب أن أدعمك فيه 🎯🤝',
    'هل يناسبك أن نتواصل لاحقاً في المساء أم تفضل وقتاً آخر؟ 🌙⏳',
    'ما السؤال الذي كنت تود طرحه ولم تسنح الفرصة بعد؟ تفضل كلي آذان صاغية 👂💡',
  ],
};

function rotateWithSeed(items: string[], seed: number): string[] {
  if (items.length <= 1) return items;
  const shift = ((seed * 5) % items.length + items.length) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

interface WritingSuggestionsModalProps {
  isOpen: boolean;
  mode: 'post' | 'message';
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  onSelectSuggestion: (text: string, insertMode: 'replace' | 'append') => void;
  onClose: () => void;
}

export const WritingSuggestionsModal: React.FC<WritingSuggestionsModalProps> = ({
  isOpen,
  mode,
  variant = 'cosmic',
  onSelectSuggestion,
  onClose,
}) => {
  const [activeCat, setActiveCat] = useState<'all' | SuggestionCategoryId>('all');
  const [search, setSearch] = useState('');
  const [insertMode, setInsertMode] = useState<'replace' | 'append'>('replace');
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const wasOpenRef = useRef(false);

  // Rotate to fresh suggestions automatically every single time the user opens the modal
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setShuffleSeed((s) => s + 1);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';

  const sourceMap = mode === 'post' ? POST_SUGGESTIONS : MESSAGE_SUGGESTIONS;

  const totalSuggestionsCount = useMemo(
    () =>
      CATEGORIES.reduce((sum, cat) => sum + sourceMap[cat.id].length, 0),
    [sourceMap]
  );

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rotatedCats = rotateWithSeed(
      CATEGORIES.map((c) => c.id),
      shuffleSeed
    ) as SuggestionCategoryId[];
    const catsToShow = activeCat === 'all' ? rotatedCats : [activeCat];
    const perCatRotated: Record<
      SuggestionCategoryId,
      Array<{ category: SuggestionCategoryMeta; text: string }>
    > = {
      literary: [],
      social: [],
      motivational: [],
      inquisitive: [],
    };

    catsToShow.forEach((catId) => {
      const meta = CATEGORIES.find((c) => c.id === catId)!;
      const rotatedTexts = rotateWithSeed(sourceMap[catId], shuffleSeed);
      rotatedTexts.forEach((text) => {
        if (!q || text.toLowerCase().includes(q) || meta.label.includes(q)) {
          perCatRotated[catId].push({ category: meta, text });
        }
      });
    });

    if (activeCat !== 'all') {
      return perCatRotated[activeCat];
    }

    // Interleave categories so every open shows a fresh, rich variety at the very top
    const interleaved: Array<{ category: SuggestionCategoryMeta; text: string }> = [];
    const maxLen = Math.max(
      ...catsToShow.map((id) => perCatRotated[id].length),
      0
    );
    for (let i = 0; i < maxLen; i++) {
      catsToShow.forEach((catId) => {
        const entry = perCatRotated[catId][i];
        if (entry) interleaved.push(entry);
      });
    }
    return interleaved;
  }, [activeCat, search, sourceMap, shuffleSeed]);

  if (!isOpen) return null;

  const renderCategoryIcon = (id: SuggestionCategoryId, className = 'w-3.5 h-3.5') => {
    if (id === 'literary') return <BookOpen className={className} />;
    if (id === 'social') return <HeartHandshake className={className} />;
    if (id === 'motivational') return <Flame className={className} />;
    return <HelpCircle className={className} />;
  };

  const panelClass = isWA
    ? 'bg-[#111b21] border border-[#2a3942] shadow-2xl wa-luminous-card'
    : isFB
    ? 'bg-[#242526] border border-[#3e4042] shadow-2xl fb-luminous-card'
    : 'cosmic-panel cosmic-panel-cyan shadow-[0_24px_80px_rgba(0,0,0,0.88)]';

  const modalContent = (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-2xl max-h-[86vh] rounded-2xl flex flex-col overflow-hidden ${panelClass}`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-2.5 px-4 py-3.5 border-b shrink-0 ${
            isWA
              ? 'bg-[#202c33] border-[#2a3942]'
              : isFB
              ? 'bg-[#242526] border-[#3e4042]'
              : 'bg-slate-950/80 border-cyan-400/30'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isWA
                  ? 'bg-[#00a884]/20 text-[#00a884]'
                  : isFB
                  ? 'bg-[#1877f2]/25 text-[#1877f2]'
                  : 'bg-gradient-to-br from-amber-500/30 to-cyan-500/25 border border-amber-300/60 text-amber-300'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                {mode === 'post' ? 'اقتراحات منشورات' : 'اقتراحات رسائل'}
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                تتجدد الاقتراحات تلقائياً في كل مرة ({visibleItems.length} اقتراح جاهز)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShuffleSeed((s) => s + 1)}
              title="عرض اقتراحات جديدة ومختلفة"
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-300/60 text-amber-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">تغيير الاقتراحات</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة الاقتراحات"
              className="w-8 h-8 rounded-xl bg-slate-900/90 hover:bg-rose-500/25 border border-white/15 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search + Insert Mode + Category Filter */}
        <div className="p-3.5 border-b border-white/10 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[180px] flex items-center gap-2 rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2">
              <Search className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  mode === 'post'
                    ? 'ابحث داخل اقتراحات المنشورات...'
                    : 'ابحث داخل اقتراحات الرسائل...'
                }
                className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none min-w-0"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-slate-950/80 border border-white/15 p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setInsertMode('replace')}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                  insertMode === 'replace'
                    ? 'bg-cyan-500/25 text-cyan-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                استبدال النص
              </button>
              <button
                type="button"
                onClick={() => setInsertMode('append')}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                  insertMode === 'append'
                    ? 'bg-cyan-500/25 text-cyan-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                إضافة للنص
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveCat('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                activeCat === 'all'
                  ? 'bg-amber-500/25 border border-amber-300 text-amber-100'
                  : 'bg-slate-900/80 border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              الكل ({totalSuggestionsCount})
            </button>
            {CATEGORIES.map((cat) => {
              const active = activeCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCat(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                    active
                      ? 'bg-cyan-500/25 border border-cyan-300 text-white shadow-[0_0_12px_rgba(34,211,238,0.3)]'
                      : 'bg-slate-900/80 border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  <span className={cat.accent}>{renderCategoryIcon(cat.id)}</span>
                  <span>{cat.label} ({sourceMap[cat.id].length})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Suggestions List */}
        <div className="flex-1 overflow-y-auto cosmic-scroll p-3.5 space-y-2.5">
          {visibleItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              لا توجد اقتراحات مطابقة لعبارة البحث الحالية.
            </div>
          ) : (
            visibleItems.map((item, idx) => (
              <button
                key={`${shuffleSeed}-${item.category.id}-${idx}`}
                type="button"
                onClick={() => {
                  onSelectSuggestion(item.text, insertMode);
                  onClose();
                }}
                className={`w-full text-right rounded-xl p-3.5 border transition-all cursor-pointer group space-y-1.5 ${
                  isWA
                    ? 'bg-[#202c33] hover:bg-[#2a3942] border-[#2a3942] hover:border-[#00a884]'
                    : isFB
                    ? 'bg-[#3a3b3c] hover:bg-[#4e4f50] border-[#4e4f50] hover:border-[#1877f2]'
                    : 'bg-slate-950/75 hover:bg-cyan-500/15 border-white/15 hover:border-amber-300/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold ${item.category.accent}`}
                  >
                    {renderCategoryIcon(item.category.id, 'w-3 h-3')}
                    <span>{item.category.label}</span>
                  </span>
                  <span className="text-[11px] font-bold text-cyan-300 opacity-80 group-hover:opacity-100">
                    إدراج في حقل الكتابة ←
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                  {item.text}
                </p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
