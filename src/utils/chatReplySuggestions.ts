import type { DirectChatMessage } from '../types';

function rotateSuggestions(pool: string[], offset: number, count = 4): string[] {
  if (pool.length <= count) return pool;
  const start = offset % pool.length;
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(pool[(start + i) % pool.length]);
  }
  return out;
}

export function generateSmartReplySuggestions(
  lastIncomingMsg: DirectChatMessage | null,
  peerName: string,
  variantOffset = 0
): string[] {
  const shortPeer = peerName.trim().split(/\s+/)[0] || 'صديقي';

  if (!lastIncomingMsg) {
    return rotateSuggestions(
      [
        `السلام عليكم ${shortPeer}، كيف حالك اليوم؟ 🌹`,
        `أهلاً بك يا ${shortPeer}! يسعدني التواصل معك ✨`,
        `مرحباً، هل لديك وقت لنتحدث قليلاً؟ 😊`,
        `ما رأيك في الروايات المنشورة الجديدة؟ 📖`,
        `صباح الخير والازدهار 🌟`,
      ],
      variantOffset
    );
  }

  if (lastIncomingMsg.messageType === 'image') {
    const caption = lastIncomingMsg.text?.trim();
    const pool = [
      'صورة رائعة جداً! ما أجمل هذه اللقطة 📸✨',
      'أبدعت! ألوانها وتفاصيلها مذهلة جداً 👏',
      'شكراً لمشاركتي هذه الصورة الجميلة 🌹',
      caption && caption !== '📷 صورة'
        ? `جميلة جداً! أعجبني تعليقك: «${caption.slice(0, 24)}» ❤️`
        : 'أحسنت الاختيار، لقطة موفقة تماماً 👍',
      'تبدو رائعة، هل التقطتها بنفسك؟ 😊',
    ];
    return rotateSuggestions(pool, variantOffset);
  }

  if (lastIncomingMsg.messageType === 'audio') {
    return rotateSuggestions(
      [
        'سمعت رسالتك الصوتية، واضح تماماً 🎧👍',
        'صوتك واضح ومفهوم، لحظة وأرد عليك بالتفصيل ✨',
        'شكراً على الرسالة الصوتية، أوافقك الرأي تماماً 👏',
        'كلام جميل ومرتب، دعنا نرتب الأمر معاً 🤝',
        'تم الاستماع بنجاح، يعطيك العافية 🌹',
      ],
      variantOffset
    );
  }

  const raw = lastIncomingMsg.text.trim();
  const lower = raw.toLowerCase();

  // 1. Islamic & Arabic Greetings
  if (/(السلام عليكم|سلام عليكم|سلام|salam)/i.test(lower)) {
    return rotateSuggestions(
      [
        `وعليكم السلام ورحمة الله وبركاته ${shortPeer} 🌹`,
        'وعليكم السلام، أهلاً وسهلاً بك! كيف حالك؟ ✨',
        'وعليكم السلام يا غالي، تفضل كيف أخدمك؟ 😊',
        'أهلاً بك وعليكم السلام، نورت المحادثة 🌟',
      ],
      variantOffset
    );
  }

  if (/(صباح الخير|صباح النور|صباحو|morning)/i.test(lower)) {
    return rotateSuggestions(
      [
        `صباح النور والسرور يا ${shortPeer} ☀️🌹`,
        'يسعد صباحك بكل خير وبركة ✨',
        'صباح الورد والازدهار، أتمنى لك يوماً جميلاً ☕',
        'صباح الخيرات! كيف أصبحت اليوم؟ 😊',
      ],
      variantOffset
    );
  }

  if (/(مساء الخير|مساء النور|مساء الورد|evening)/i.test(lower)) {
    return rotateSuggestions(
      [
        `مساء النور والجمال يا ${shortPeer} 🌙✨`,
        'مساء الورد، كيف حالك وكيف يومك؟ 🌹',
        'أهلاً بك، مساء السعادة والطمأنينة 🤍',
        'مساء الخير يا غالي، يسعدني حديثك 😊',
      ],
      variantOffset
    );
  }

  if (/(مرحبا|أهلا|اهلا|هلا|كيف حالك|كيفك|شلونك|أخبارك|اخبارك|عامل ايه|hello|hi)/i.test(lower)) {
    return rotateSuggestions(
      [
        `أهلاً بك يا ${shortPeer}! الحمد لله أنا بخير، وأنت؟ 😊`,
        'حياك الله يا غالي، كل الأمور طيبة ولله الحمد ✨',
        'هلا والله! يسعدني تواصلك معي 🌹',
        'أهلاً وسهلاً، مستعد للحديث معك الآن 👍',
      ],
      variantOffset
    );
  }

  // 2. Gratitude / Thanks
  if (/(شكرا|شكراً|مشكور|يعطيك العافية|جزاك الله|تسلم|ممنون|thanks|thank you)/i.test(lower)) {
    return rotateSuggestions(
      [
        `العفو يا ${shortPeer}، في خدمتك دائماً 🤍`,
        'الله يعافيك ويسعدك، لا شكر على واجب ✨',
        'واجبنا يا غالي، أي وقت تحتاج مساعدة أنا حاضر 🙏',
        'تسلم من كل شر، أسعدتني كلماتك 🌹',
      ],
      variantOffset
    );
  }

  // 3. Literature, Novels, Books & Files
  if (/(رواية|روايه|فصل|فصول|كتاب|كتب|قصة|قصه|مكتبة|قرأت|قراءة|أدب|عاصم|pdf|ملف)/i.test(lower)) {
    return rotateSuggestions(
      [
        'أسلوب رائع! سأقرأ الفصل الآن وأشاركك رأيي 📖✨',
        'ممتاز جداً، هل يمكنك إرسال ملف الكتاب أو اسمه؟ 📚',
        'فكرة أدبية مبدعة! بانتظار الفصل القادم بفارغ الصبر 🌟',
        'لقد حفظتها في مكتبتي الخاصة لأستمتع بقراءتها 🔖',
        'ما شاء الله، خيالك في السرد متقن للغاية ✒️',
      ],
      variantOffset
    );
  }

  // 4. Calls / Voice / Video / Scheduling
  if (/(اتصال|مكالمة|مكالمه|فيديو|صوت|نتصل|اكلمك|أكلمك|متفرغ|فاضي|موعد|الساعة|غدا|بكرة|اليوم)/i.test(lower)) {
    return rotateSuggestions(
      [
        'نعم أنا متاح الآن، يمكنك بدء المكالمة 📞✨',
        'دقائق قليلة فقط وأكون جاهزاً للاتصال بك 👍',
        'الموعد مناسب جداً لي، لنتواصل في ذلك الوقت 🤝',
        'أفضل التحدث رسالة صوتية أو مكالمة صوتية الآن 🎤',
        'أرسل لي إشارة عندما تكون مستعداً تماماً ✅',
      ],
      variantOffset
    );
  }

  // 5. Apologies
  if (/(آسف|اسف|عذرا|عذراً|اعذرني|سامحني|معلش|تأخرت|sorry)/i.test(lower)) {
    return rotateSuggestions(
      [
        `ولا يهمك أبداً يا ${shortPeer}، معذور بالتأكيد 🤍`,
        'لا داعي للاعتذار إطلاقاً، خذ راحتك تماماً 😊',
        'كل شيء على ما يرام، يسعدني تواصلك في أي وقت ✨',
        'عذرك مقبول، طمني عنك الآن 🌹',
      ],
      variantOffset
    );
  }

  // 6. Farewells
  if (/(مع السلامة|وداعا|تصبح على خير|في أمان الله|الله يحفظك|باي|bye|goodnight)/i.test(lower)) {
    return rotateSuggestions(
      [
        'في أمان الله وحفظه، نلتقي على خير 🌙✨',
        `تصبح على ألف خير يا ${shortPeer} 🤍`,
        'مع السلامة، أتمنى لك وقتاً سعيداً وموفقاً 🌹',
        'أستودعك الله، أراك قريباً بإذن الله 👋',
      ],
      variantOffset
    );
  }

  // 7. Praise / Excitement
  if (/(جميل|رائع|ممتاز|مبدع|حلو|اسطوري|أسطوري|عظيم|فنان|أحسنت|احسنت|برافو|روعة)/i.test(lower)) {
    return rotateSuggestions(
      [
        'تسلم من ذوقك الرفيع يا غالي 🌟🙏',
        'شهادتك أعتز بها كثيراً، القادم أجمل بإذن الله ✨',
        'هذا من لطفك، شكراً لتحفيزك الدائم ❤️',
        'نسعى دائماً لتقديم الأفضل معكم 🚀',
      ],
      variantOffset
    );
  }

  // 8. Questions
  if (/[؟?]/.test(raw) || /^(هل|كيف|لماذا|ليش|متى|أين|وين|ايش|وش|ماذا|ما |كم |من )/.test(lower)) {
    return rotateSuggestions(
      [
        'نعم بالتأكيد، أوافقك الرأي تماماً 👍',
        'سؤال مهم! دعني أوضح لك الفكرة باختصار ✨',
        'بحسب ما جربته، نعم الطريقة تعمل بشكل ممتاز ✅',
        'دعني أتأكد من هذه النقطة وأرد عليك حالاً ⏳',
        'ماذا تقترح أنت؟ أحب سماع وجهة نظرك 💬',
      ],
      variantOffset
    );
  }

  // 9. General conversational replies
  return rotateSuggestions(
    [
      'وصلت الفكرة تماماً، أحسنت! 👍✨',
      'كلام جميل ومقنع جداً، أوافقك الرأي 💯',
      'هل يمكنك إرسال تفاصيل أو صورة توضيحية أكثر؟ 🖼️',
      'ممتاز، سأبدأ العمل على ذلك الآن 🚀',
      `شكراً لك يا ${shortPeer} على هذه المشاركة الرائعة 🌹`,
    ],
    variantOffset
  );
}
