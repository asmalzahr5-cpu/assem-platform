/**
 * Built-in instant UI translation dictionary for core platform labels.
 * Arabic ('ar') is the source language; switching back to 'ar' restores originals immediately.
 * Column order for DICT_LANGS:
 *  0: en, 1: fr, 2: es, 3: de, 4: tr, 5: ru, 6: zh-CN, 7: ja,
 *  8: ko, 9: hi, 10: ur, 11: fa, 12: pt, 13: it, 14: id
 */

export const DICT_LANGS = [
  'en',
  'fr',
  'es',
  'de',
  'tr',
  'ru',
  'zh-CN',
  'ja',
  'ko',
  'hi',
  'ur',
  'fa',
  'pt',
  'it',
  'id',
] as const;

export type DictLangCode = (typeof DICT_LANGS)[number];

const RAW_ENTRIES: Record<string, readonly string[]> = {
  // Brand & Top Bar
  'عاصم': ['Assem', 'Assem', 'Assem', 'Assem', 'Assem', 'Ассем', '阿西姆', 'アッセム', '아셈', 'आसिम', 'عاصم', 'عاصم', 'Assem', 'Assem', 'Assem'],
  'لعالم مزدهر واسع': ['For a Vast Prosperous World', 'Pour un vaste monde prospère', 'Por un vasto mundo próspero', 'Für eine weite blühende Welt', 'Geniş ve müreffeh bir dünya için', 'Для большого процветающего мира', '共赴广阔繁荣世界', '広く豊かな世界へ', '넓고 번영하는 세상을 위해', 'एक विशाल समृद्ध विश्व के लिए', 'ایک وسیع خوشحال دنیا کے لیے', 'برای جهانی گسترده و شکوفا', 'Para um vasto mundo próspero', 'Per un vasto mondo prospero', 'Untuk dunia yang luas dan makmur'],
  'متصل الآن': ['Online now', 'En ligne', 'En línea', 'Jetzt online', 'Çevrimiçi', 'В сети', '当前在线', 'オンライン', '온라인', 'अभी ऑनलाइन', 'ابھی آن لائن', 'هم‌اکنون آنلاین', 'Online agora', 'Online ora', 'Sedang online'],
  'الكون': ['Universe', 'Univers', 'Universo', 'Universum', 'Evren', 'Вселенная', '宇宙', 'ユニバース', '유니버스', 'ब्रह्मांड', 'کائنات', 'کیهان', 'Universo', 'Universo', 'Semesta'],
  'بحث سريع في الروايات والفصول والمستخدمين...': ['Quick search novels, chapters & users...', 'Recherche rapide romans, chapitres...', 'Búsqueda rápida novelas, capítulos...', 'Schnellsuche Romane, Kapitel...', 'Roman, bölüm ve kullanıcı ara...', 'Быстрый поиск романов и пользователей...', '快速搜索小说、章节和用户...', '小説・章・ユーザーをクイック検索...', '소설, 챕터, 사용자 빠른 검색...', 'उपन्यास, अध्याय और उपयोगकर्ता खोजें...', 'ناول، ابواب اور صارفین تلاش کریں...', 'جستجوی سریع رمان‌ها و کاربران...', 'Busca rápida romances e usuários...', 'Ricerca rapida romanzi e utenti...', 'Cari cepat novel, bab & pengguna...'],
  'ابحث في الروايات والمستخدم...': ['Search novels & users...', 'Rechercher romans...', 'Buscar novelas...', 'Romane suchen...', 'Roman ara...', 'Поиск романов...', '搜索小说...', '小説を検索...', '소설 검색...', 'उपन्यास खोजें...', 'ناول تلاش کریں...', 'جستجوی رمان...', 'Buscar romances...', 'Cerca romanzi...', 'Cari novel...'],

  // Main Sidebar
  'القائمة الرئيسية': ['Main Menu', 'Menu principal', 'Menú principal', 'Hauptmenü', 'Ana Menü', 'Главное меню', '主菜单', 'メインメニュー', '메인 메뉴', 'मुख्य मेनू', 'مین مینو', 'منوی اصلی', 'Menu Principal', 'Menu Principale', 'Menu Utama'],
  'مركز الميزات الضخمة': ['Mega Features Hub', 'Centre des fonctionnalités', 'Centro de funciones', 'Mega-Funktionszentrum', 'Mega Özellik Merkezi', 'Центр мега-функций', '超级功能中心', 'メガ機能ハブ', '메가 기능 허브', 'मेगा फीचर्स हब', 'میگا فیچرز ہب', 'مرکز امکانات بزرگ', 'Central de Recursos', 'Hub Funzionalità', 'Pusat Fitur Mega'],
  'الروايات وفصولها': ['Novels & Chapters', 'Romans et chapitres', 'Novelas y capítulos', 'Romane & Kapitel', 'Romanlar ve Bölümler', 'Романы и главы', '小说与章节', '小説と章', '소설 및 챕터', 'उपन्यास और अध्याय', 'ناول اور ابواب', 'رمان‌ها و فصل‌ها', 'Romances e Capítulos', 'Romanzi e Capitoli', 'Novel & Bab'],
  'التواصل الاجتماعي': ['Social Community', 'Communauté sociale', 'Comunidad social', 'Soziale Gemeinschaft', 'Sosyal Topluluk', 'Социальная сеть', '社交互动', 'コミュニティ', '소셜 커뮤니티', 'सामाजिक समुदाय', 'سماجی رابطہ', 'شبکه اجتماعی', 'Comunidade Social', 'Community Social', 'Komunitas Sosial'],
  'ذكاء عاصم والأدوات': ['Tools & Workspace', 'Outils et studio', 'Herramientas', 'Werkzeuge', 'Araçlar', 'Инструменты', '工具与工作室', 'ツール', '도구 및 스튜디오', 'उपकरण', 'ٹولز اور اسٹوڈیو', 'ابزارها', 'Ferramentas', 'Strumenti', 'Alat & Studio'],
  'استوديو مشاهد 3D': ['3D Scenes Studio', 'Studio 3D', 'Estudio 3D', '3D-Studio', '3D Sahne Stüdyosu', '3D-студия', '3D 场景工作室', '3Dスタジオ', '3D 스튜디오', '3D स्टूडियो', '3D اسٹوڈیو', 'استودیو سه بعدی', 'Estúdio 3D', 'Studio 3D', 'Studio 3D'],
  'واحة الاقتباسات والصوتيات': ['Quotes & Audio Oasis', 'Oasis Citations & Audio', 'Oasis de Citas y Audio', 'Zitate & Audio', 'Alıntı ve Ses Vahası', 'Оазис цитат и аудио', '语录与音频绿洲', '名言と音声', '명언 및 오디오', 'उद्धरण और ऑडियो', 'اقوال اور آڈیو', 'واحه نقل‌قول و صوت', 'Oásis de Citações', 'Oasi Citazioni', 'Oasis Kutipan & Audio'],
  'متصفح عاصم': ['Assem Browser', 'Navigateur Assem', 'Navegador Assem', 'Assem Browser', 'Assem Tarayıcı', 'Браузер Assem', '阿西姆浏览器', 'ブラウザ', '브라우저', 'ब्राउज़र', 'عاصم براؤزر', 'مرورگر عاصم', 'Navegador Assem', 'Browser Assem', 'Peramban Assem'],
  'مكتبة عاصم الزاهر': ['Assem Library', 'Bibliothèque Assem', 'Biblioteca Assem', 'Assem Bibliothek', 'Assem Kütüphanesi', 'Библиотека Assem', '阿西姆图书馆', '図書館', '도서관', 'पुस्तकालय', 'عاصم لائبریری', 'کتابخانه عاصم', 'Biblioteca Assem', 'Biblioteca Assem', 'Perpustakaan Assem'],
  'ملفات ووسائط': ['Files & Media', 'Fichiers et médias', 'Archivos y medios', 'Dateien & Medien', 'Dosyalar ve Medya', 'Файлы и медиа', '文件与媒体', 'ファイルとメディア', '파일 및 미디어', 'फ़ाइलें और मीडिया', 'فائلیں اور میڈیا', 'فایل‌ها و رسانه', 'Arquivos e Mídia', 'File e Media', 'File & Media'],
  'الإعدادات': ['Settings', 'Paramètres', 'Ajustes', 'Einstellungen', 'Ayarlar', 'Настройки', '设置', '設定', '설정', 'सेटिंग्स', 'ترتیبات', 'تنظیمات', 'Configurações', 'Impostazioni', 'Pengaturan'],
  'المساعدة': ['Help', 'Aide', 'Ayuda', 'Hilfe', 'Yardım', 'Помощь', '帮助', 'ヘルプ', '도움말', 'सहायता', 'مدد', 'راهنما', 'Ajuda', 'Aiuto', 'Bantuan'],
  'تكبير القائمة': ['Expand Menu', 'Agrandir le menu', 'Ampliar menú', 'Menü erweitern', 'Menüyü Büyüt', 'Развернуть меню', '展开菜单', 'メニューを拡大', '메뉴 확대', 'मेनू बड़ा करें', 'مینو بڑا کریں', 'بزرگ کردن منو', 'Expandir Menu', 'Espandi Menu', 'Perluas Menu'],

  // Bottom Dock
  'الدعم الفني': ['Support', 'Support', 'Soporte', 'Support', 'Destek', 'Поддержка', '技术支持', 'サポート', '지원', 'सहायता केंद्र', 'تکنیکی مدد', 'پشتیبانی', 'Suporte', 'Supporto', 'Dukungan'],
  'رفع الملفات': ['Upload Files', 'Téléverser', 'Subir archivos', 'Hochladen', 'Dosya Yükle', 'Загрузить файлы', '上传文件', 'アップロード', '파일 업로드', 'फ़ाइल अपलोड करें', 'فائلیں اپ لوڈ کریں', 'آپلود فایل‌ها', 'Enviar Arquivos', 'Carica File', 'Unggah File'],
  'المجتمع': ['Community', 'Communauté', 'Comunidad', 'Gemeinschaft', 'Topluluk', 'Сообщество', '社区', 'コミュニティ', '커뮤니티', 'समुदाय', 'کمیونٹی', 'جامعه', 'Comunidade', 'Community', 'Komunitas'],
  'الروايات': ['Novels', 'Romans', 'Novelas', 'Romane', 'Romanlar', 'Романы', '小说', '小説', '소설', 'उपन्यास', 'ناول', 'رمان‌ها', 'Romances', 'Romanzi', 'Novel'],
  'المنشورات والدردشة': ['Posts & Chat', 'Posts & Chat', 'Posts y Chat', 'Beiträge & Chat', 'Gönderiler ve Sohbet', 'Посты и чат', '动态与聊天', '投稿とチャット', '게시물 및 채팅', 'पोस्ट और चैट', 'پوسٹس اور چیٹ', 'پست‌ها و گفتگو', 'Posts e Chat', 'Post e Chat', 'Postingan & Chat'],
  'مكالمات فيديو': ['Video Calls', 'Appels vidéo', 'Videollamadas', 'Videoanrufe', 'Görüntülü Aramalar', 'Видеозвонки', '视频通话', 'ビデオ通話', '영상 통화', 'वीडियो कॉल', 'ویڈیو کالز', 'تماس تصویری', 'Chamadas de Vídeo', 'Videochiamate', 'Panggilan Video'],
  'مكالمات صوتية': ['Voice Calls', 'Appels audio', 'Llamadas de voz', 'Sprachanrufe', 'Sesli Aramalar', 'Аудиозвонки', '语音通话', '音声通話', '음성 통화', 'वॉयस कॉल', 'صوتی کالز', 'تماس صوتی', 'Chamadas de Voz', 'Chiamate Vocali', 'Panggilan Suara'],

  // Novels & Library
  'مكتبة الروايات': ['Novels Library', 'Bibliothèque de romans', 'Biblioteca de novelas', 'Romanbibliothek', 'Roman Kütüphanesi', 'Библиотека романов', '小说书库', '小説ライブラリ', '소설 라이브러리', 'उपन्यास पुस्तकालय', 'ناول لائبریری', 'کتابخانه رمان', 'Biblioteca de Romances', 'Libreria Romanzi', 'Perpustakaan Novel'],
  'قراءة': ['Read', 'Lire', 'Leer', 'Lesen', 'Oku', 'Читать', '阅读', '読む', '읽기', 'पढ़ें', 'پڑھیں', 'خواندن', 'Ler', 'Leggi', 'Baca'],
  'تحميل': ['Download', 'Télécharger', 'Descargar', 'Herunterladen', 'İndir', 'Скачать', '下载', 'ダウンロード', '다운로드', 'डाउनलोड', 'ڈاؤن لوڈ', 'دانلود', 'Baixar', 'Scarica', 'Unduh'],
  'رفع مستندات': ['Upload Docs', 'Importer PDF', 'Subir docs', 'Dokumente', 'Belge Yükle', 'Загрузить PDF', '上传文档', '文書をアップロード', '문서 업로드', 'दस्तावेज़ अपलोड करें', 'دستاویزات اپ لوڈ', 'آپلود اسناد', 'Enviar Docs', 'Carica Doc', 'Unggah Dokumen'],
  'نسخ الرابط': ['Copy Link', 'Copier le lien', 'Copiar enlace', 'Link kopieren', 'Bağlantıyı Kopyala', 'Копировать ссылку', '复制链接', 'リンクをコピー', '링크 복사', 'लिंक कॉपी करें', 'لنک کاپی کریں', 'کپی لینک', 'Copiar Link', 'Copia Link', 'Salin Tautan'],
  'الدخول للمكتبات المتصلة': ['Open Connected Libraries', 'Ouvrir bibliothèques', 'Abrir bibliotecas', 'Bibliotheken öffnen', 'Bağlı Kütüphaneler', 'Открыть библиотеки', '进入联网书库', '連携図書館を開く', '연결된 도서관 열기', 'जुड़े पुस्तकालय खोलें', 'منسلک لائبریریاں کھولیں', 'ورود به کتابخانه‌ها', 'Abrir Bibliotecas', 'Apri Librerie', 'Buka Perpustakaan'],
  'المنشورة': ['Published', 'Publiés', 'Publicados', 'Veröffentlicht', 'Yayınlanan', 'Опубликованные', '已发布', '公開済み', '게시됨', 'प्रकाशित', 'شائع شدہ', 'منتشر شده', 'Publicados', 'Pubblicati', 'Diterbitkan'],
  'مكتبتي': ['My Library', 'Ma bibliothèque', 'Mi biblioteca', 'Meine Bibliothek', 'Kütüphanem', 'Моя библиотека', '我的书库', 'マイライブラリ', '내 서재', 'मेरा पुस्तकालय', 'میری لائبریری', 'کتابخانه من', 'Minha Biblioteca', 'La mia libreria', 'Perpustakaan Saya'],
  'نشر رواية للجميع': ['Publish Novel for All', 'Publier un roman', 'Publicar novela', 'Roman veröffentlichen', 'Roman Yayınla', 'Опубликовать роман', '发布小说', '小説を公開', '소설 게시', 'उपन्यास प्रकाशित करें', 'ناول شائع کریں', 'انتشار رمان', 'Publicar Romance', 'Pubblica Romanzo', 'Terbitkan Novel'],
  'كل الروايات الأصلية والمكتبات المتصلة': ['Real books & connected libraries', 'Livres réels et bibliothèques', 'Libros reales y bibliotecas', 'Echte Bücher & Bibliotheken', 'Gerçek kitaplar ve kütüphaneler', 'Настоящие книги и библиотеки', '真实书籍与联网书库', '本物の書籍と連携図書館', '실제 도서 및 연결된 도서관', 'असली पुस्तकें और पुस्तकालय', 'اصل کتابیں اور منسلک لائبریریاں', 'کتاب‌های واقعی و کتابخانه‌ها', 'Livros reais e bibliotecas', 'Libri reali e librerie', 'Buku asli & perpustakaan terhubung'],

  // Social / Stories / Reels
  'قصة': ['Story', 'Story', 'Historia', 'Story', 'Hikaye', 'История', '动态', 'ストーリー', '스토리', 'स्टोरी', 'اسٹوری', 'استوری', 'Story', 'Storia', 'Cerita'],
  'قصتك': ['Your Story', 'Votre story', 'Tu historia', 'Deine Story', 'Hikayen', 'Ваша история', '你的动态', 'あなたのストーリー', '내 스토리', 'आपकी स्टोरी', 'آپ کی اسٹوری', 'استوری شما', 'Seu Story', 'La tua storia', 'Ceritamu'],
  'صورة': ['Photo', 'Photo', 'Foto', 'Foto', 'Fotoğraf', 'Фото', '图片', '写真', '사진', 'फ़ोटो', 'تصویر', 'عکس', 'Foto', 'Foto', 'Foto'],
  'فيديو': ['Video', 'Vidéo', 'Vídeo', 'Video', 'Video', 'Видео', '视频', '動画', '동영상', 'वीडियो', 'ویڈیو', 'ویدیو', 'Vídeo', 'Video', 'Video'],
  'اقتراحات': ['Suggestions', 'Suggestions', 'Sugerencias', 'Vorschläge', 'Öneriler', 'Предложения', '建议', 'おすすめ', '추천', 'सुझाव', 'تجاویز', 'پیشنهادها', 'Sugestões', 'Suggerimenti', 'Saran'],
  'عامة': ['Public', 'Public', 'Público', 'Öffentlich', 'Herkese Açık', 'Публично', '公开', '公開', '전체 공개', 'सार्वजनिक', 'عوامی', 'عمومی', 'Público', 'Pubblico', 'Publik'],
  'نشر': ['Post', 'Publier', 'Publicar', 'Posten', 'Paylaş', 'Опубликовать', '发布', '投稿', '게시', 'पोस्ट', 'پوسٹ', 'انتشار', 'Publicar', 'Pubblica', 'Posting'],
  'مشاركة': ['Share', 'Partager', 'Compartir', 'Teilen', 'Paylaş', 'Поделиться', '分享', 'シェア', '공유', 'शेयर', 'شیئر', 'اشتراک', 'Compartilhar', 'Condividi', 'Bagikan'],
  'الكل': ['All', 'Tout', 'Todo', 'Alle', 'Tümü', 'Все', '全部', 'すべて', '전체', 'सभी', 'سب', 'همه', 'Todos', 'Tutti', 'Semua'],
  'ريلز': ['Reels', 'Reels', 'Reels', 'Reels', 'Reels', 'Рилсы', '短视频', 'リール', '릴스', 'रील्स', 'ریلز', 'ریلز', 'Reels', 'Reels', 'Reels'],

  // Settings Top Bar & Tabs
  'نمط واجهة المنصة والتبديل السريع': ['Platform Interface & Quick Switch', 'Interface et bascule rapide', 'Interfaz y cambio rápido', 'Oberfläche & Schnellwechsel', 'Arayüz ve Hızlı Geçiş', 'Интерфейс и быстрое переключение', '界面模式与快速切换', 'インターフェース切替', '인터페이스 빠른 전환', 'इंटरफ़ेस और त्वरित स्विच', 'انٹرفیس اور تیز تبدیلی', 'نمای رابط و تعویض سریع', 'Interface e Troca Rápida', 'Interfaccia e Cambio Rapido', 'Antarmuka & Ganti Cepat'],
  'بدّل التصميم فوراً أو اختر ملف تفضيلات جاهز مع إمكانية التصدير والاستيراد': ['Switch layout instantly or import/export preferences', 'Changez le style ou exportez vos réglages', 'Cambia el diseño o exporta tus ajustes', 'Design sofort wechseln oder exportieren', 'Tasarımı anında değiştirin veya dışa aktarın', 'Мгновенно меняйте стиль и настройки', '即时切换布局或导入导出设置', 'レイアウト切替と設定の保存', '레이아웃 즉시 전환 및 설정 내보내기', 'तुरंत लेआउट बदलें या सेटिंग्स आयात करें', 'ڈیزائن فوری بدلیں یا سیٹنگز برآمد کریں', 'طراحی را فوری تغییر دهید یا ذخیره کنید', 'Alterne o layout ou exporte ajustes', 'Cambia layout o esporta preferenze', 'Ganti tata letak atau ekspor pengaturan'],
  'إعدادات الميزات الـ10 الضخمة': ['Mega 10 Features', '10 Méga-fonctions', '10 Mega funciones', '10 Mega-Funktionen', '10 Mega Özellik', '10 мега-функций', '10大超级功能', '10のメガ機能', '10대 메가 기능', '10 मेगा सुविधाएँ', '10 میگا خصوصیات', '۱۰ ویژگی بزرگ', '10 Mega Recursos', '10 Mega Funzioni', '10 Fitur Mega'],
  'دليل الاستخدام': ['User Guide', 'Guide', 'Guía', 'Anleitung', 'Kullanım Kılavuzu', 'Руководство', '使用指南', '使い方ガイド', '사용 가이드', 'उपयोग गाइड', 'استعمال کی گائیڈ', 'راهنمای استفاده', 'Guia de Uso', 'Guida', 'Panduan'],
  'أوضاع جاهزة:': ['Presets:', 'Préréglages :', 'Preajustes:', 'Vorlagen:', 'Hazır Modlar:', 'Пресеты:', '预设模式：', 'プリセット:', '프리셋:', 'प्रीसेट:', 'تیار موڈز:', 'حالت‌های آماده:', 'Modos:', 'Predefiniti:', 'Preset:'],
  'سينما كونية كاملة': ['Full Cosmic Cinema', 'Cinéma cosmique', 'Cine cósmico', 'Volles Kino', 'Tam Kozmik Sinema', 'Космическое кино', '全宇宙影院', 'コズミックシネマ', '풀 코스믹 시네마', 'पूर्ण कॉस्मिक सिनेमा', 'مکمل کاسمک سینما', 'سینمای کیهانی کامل', 'Cinema Cósmico', 'Cinema Cosmico', 'Sinema Kosmik'],
  'وضع القراءة العميقة': ['Deep Reading Mode', 'Mode lecture', 'Lectura profunda', 'Lesemodus', 'Derin Okuma Modu', 'Глубокое чтение', '深度阅读模式', '集中読書モード', '집중 독서 모드', 'गहन पठन मोड', 'گہری مطالعہ موڈ', 'حالت مطالعه عمیق', 'Modo Leitura', 'Modalità Lettura', 'Mode Baca'],
  'أداء أقصى وتوفير بطارية': ['Max Performance', 'Perf. max & batterie', 'Máximo rendimiento', 'Max. Leistung', 'Maks. Performans', 'Макс. производительность', '极致省电性能', '省電力モード', '최대 성능 및 절전', 'अधिकतम प्रदर्शन', 'زیادہ کارکردگی', 'عملکرد حداکثری', 'Desempenho Máx.', 'Prestazioni Max', 'Performa Maks.'],
  'استعادة الافتراضي': ['Reset Defaults', 'Réinitialiser', 'Restablecer', 'Zurücksetzen', 'Varsayılana Dön', 'По умолчанию', '恢复默认', '初期設定に戻す', '기본값 복원', 'डिफ़ॉल्ट रीसेट करें', 'ڈیفالٹ بحال کریں', 'بازنشانی پیش‌فرض', 'Restaurar Padrão', 'Ripristina', 'Reset Default'],
  'ابحث داخل أقسام الإعدادات...': ['Search settings sections...', 'Rechercher dans les paramètres...', 'Buscar en ajustes...', 'Einstellungen durchsuchen...', 'Ayarlarda ara...', 'Поиск по настройкам...', '搜索设置分类...', '設定項目を検索...', '설정 검색...', 'सेटिंग्स खोजें...', 'ترتیبات تلاش کریں...', 'جستجو در تنظیمات...', 'Buscar configurações...', 'Cerca impostazioni...', 'Cari pengaturan...'],

  // All Settings Tabs
  'الحساب والملف الشخصي': ['Account & Profile', 'Compte et profil', 'Cuenta y perfil', 'Konto & Profil', 'Hesap ve Profil', 'Аккаунт и профиль', '账户与个人资料', 'アカウントとプロフィール', '계정 및 프로필', 'खाता और प्रोफ़ाइल', 'اکاؤنٹ اور پروفائل', 'حساب و پروفایل', 'Conta e Perfil', 'Account e Profilo', 'Akun & Profil'],
  'اللغة والترجمة': ['Language & Translation', 'Langue et traduction', 'Idioma y traducción', 'Sprache & Übersetzung', 'Dil ve Çeviri', 'Язык и перевод', '语言与翻译', '言語と翻訳', '언어 및 번역', 'भाषा और अनुवाद', 'زبان اور ترجمہ', 'زبان و ترجمه', 'Idioma e Tradução', 'Lingua e Traduzione', 'Bahasa & Terjemahan'],
  'مصمم الواجهة والسمات والألوان': ['Theme & Interface Designer', 'Thèmes et design', 'Diseño y temas', 'Design & Farben', 'Tema ve Arayüz', 'Темы и дизайн', '界面设计与主题', 'テーマとデザイン', '테마 및 인터페이스', 'थीम और डिज़ाइन', 'تھیم اور ڈیزائن', 'طراحی و رنگ‌ها', 'Temas e Interface', 'Temi e Design', 'Tema & Desain'],
  'الذكاء الاصطناعي و3D والاستوديو': ['AI, 3D & Studio', 'IA, 3D et studio', 'IA, 3D y estudio', 'KI, 3D & Studio', 'YZ, 3D ve Stüdyo', 'ИИ, 3D и студия', 'AI、3D 与工作室', 'AI・3D・スタジオ', 'AI, 3D 및 스튜디오', 'AI, 3D और स्टूडियो', 'AI، 3D اور اسٹوڈیو', 'هوش مصنوعی و 3D', 'IA, 3D e Estúdio', 'IA, 3D e Studio', 'AI, 3D & Studio'],
  'الروايات والمكتبة والقراءة': ['Novels, Library & Reader', 'Romans et lecture', 'Novelas y lectura', 'Romane & Leser', 'Romanlar ve Okuyucu', 'Романы и чтение', '小说、书库与阅读', '小説と読書設定', '소설 및 독서 설정', 'उपन्यास और रीडर', 'ناول اور مطالعہ', 'رمان و کتابخانه', 'Romances e Leitura', 'Romanzi e Lettura', 'Novel & Pembaca'],
  'الوسائط والتخزين والتحميلات': ['Media, Storage & Downloads', 'Médias et stockage', 'Medios y almacenamiento', 'Medien & Speicher', 'Medya ve Depolama', 'Медиа и хранилище', '媒体、存储与下载', 'メディアと保存', '미디어 및 저장공간', 'मीडिया और स्टोरेज', 'میڈیا اور اسٹوریج', 'رسانه و حافظه', 'Mídia e Armazenamento', 'Media e Archiviazione', 'Media & Penyimpanan'],
  'إمكانية الوصول والراحة البصرية': ['Accessibility & Comfort', 'Accessibilité', 'Accesibilidad', 'Barrierefreiheit', 'Erişilebilirlik', 'Доступность', '无障碍与视觉舒适', 'アクセシビリティ', '접근성 및 시각 보호', 'सुगम्यता', 'رسائی اور بصری آرام', 'دسترسی‌پذیری', 'Acessibilidade', 'Accessibilità', 'Aksesibilitas'],
  'الإشعارات وساعات الهدوء والدردشة': ['Notifications & Quiet Hours', 'Notifications et chat', 'Notificaciones y chat', 'Benachrichtigungen', 'Bildirimler ve Sohbet', 'Уведомления и чат', '通知与免打扰', '通知とチャット', '알림 및 방해 금지', 'सूचनाएं और चैट', 'اطلاعات اور چیٹ', 'اعلان‌ها و چت', 'Notificações e Chat', 'Notifiche e Chat', 'Notifikasi & Chat'],
  'المكالمات والصوت والفيديو': ['Calls, Audio & Video', 'Appels, audio et vidéo', 'Llamadas y audio', 'Anrufe, Audio & Video', 'Aramalar ve Ses', 'Звонки, аудио и видео', '通话与音视频', '通話・音声・映像', '통화, 오디오 및 비디오', 'कॉल, ऑडियो और वीडियो', 'کالز، آڈیو اور ویڈیو', 'تماس، صدا و تصویر', 'Chamadas e Áudio', 'Chiamate e Audio', 'Panggilan & Audio'],
  'الخصوصية والظهور': ['Privacy & Visibility', 'Confidentialité', 'Privacidad', 'Datenschutz', 'Gizlilik', 'Конфиденциальность', '隐私与可见性', 'プライバシー', '개인정보 보호', 'गोपनीयता', 'رازداری اور ظاہریت', 'حریم خصوصی', 'Privacidade', 'Privacy', 'Privasi'],
  'طلبات الصداقة والرسائل': ['Friend & Message Requests', 'Demandes d’amis', 'Solicitudes de amistad', 'Freundschaftsanfragen', 'Arkadaşlık İstekleri', 'Запросы в друзья', '好友与消息请求', '友達リクエスト', '친구 및 메시지 요청', 'मित्र अनुरोध', 'دوستی کی درخواستیں', 'درخواست‌های دوستی', 'Pedidos de Amizade', 'Richieste di Amicizia', 'Permintaan Pertemanan'],
  'قفل التطبيق والأمان الحيوي': ['App Lock & Biometrics', 'Verrouillage biométrique', 'Bloqueo y biometría', 'App-Sperre & Biometrie', 'Uygulama Kilidi', 'Блокировка и биометрия', '应用锁与生物识别', 'アプリロックと生体認証', '앱 잠금 및 생체 인증', 'ऐप लॉक और बायोमेट्रिक', 'ایپ لاک اور بائیومیٹرک', 'قفل برنامه و بیومتریک', 'Bloqueio e Biometria', 'Blocco App e Biometria', 'Kunci Aplikasi'],
  'سلاسة القوائم والأداء': ['Menu Smoothness & Speed', 'Fluidité et performance', 'Fluidez y rendimiento', 'Menü-Leistung', 'Menü Akıcılığı', 'Плавность меню', '菜单流畅与性能', 'メニュー動作と性能', '메뉴 부드러움 및 성능', 'मेनू प्रदर्शन', 'مینو کی روانی', 'روانی منو و سرعت', 'Fluidez e Desempenho', 'Fluidità e Velocità', 'Kelancaran Menu'],
  'لوحة المفاتيح والشاشة': ['Keyboard & Display', 'Clavier et écran', 'Teclado y pantalla', 'Tastatur & Bildschirm', 'Klavye ve Ekran', 'Клавиатура и экран', '键盘与显示', 'キーボードと画面', '키보드 및 화면', 'कीबोर्ड और स्क्रीन', 'کی بورڈ اور اسکرین', 'صفحه‌کلید و نمایش', 'Teclado e Tela', 'Tastiera e Schermo', 'Keyboard & Layar'],
  'متصفح عاصم والبحث': ['Browser & Search', 'Navigateur et recherche', 'Navegador y búsqueda', 'Browser & Suche', 'Tarayıcı ve Arama', 'Браузер и поиск', '浏览器与搜索', 'ブラウザと検索', '브라우저 및 검색', 'ब्राउज़र और खोज', 'براؤزر اور تلاش', 'مرورگر و جستجو', 'Navegador e Busca', 'Browser e Ricerca', 'Peramban & Pencarian'],
  'الأمان والنسخ الاحتياطي': ['Security & Backup', 'Sécurité et sauvegarde', 'Seguridad y respaldo', 'Sicherheit & Backup', 'Güvenlik ve Yedekleme', 'Безопасность и копии', '安全与备份', 'セキュリティとバックアップ', '보안 및 백업', 'सुरक्षा और बैकअप', 'سیکیورٹی اور بیک اپ', 'امنیت و پشتیبان', 'Segurança e Backup', 'Sicurezza e Backup', 'Keamanan & Cadangan'],

  // Account & Profile
  'تغيير الصورة': ['Change Photo', 'Changer photo', 'Cambiar foto', 'Foto ändern', 'Fotoğraf Değiştir', 'Сменить фото', '更换头像', '写真を変更', '사진 변경', 'फ़ोटो बदलें', 'تصویر تبدیل کریں', 'تغییر تصویر', 'Trocar Foto', 'Cambia Foto', 'Ganti Foto'],
  'إزالة': ['Remove', 'Supprimer', 'Quitar', 'Entfernen', 'Kaldır', 'Удалить', '移除', '削除', '제거', 'हटाएं', 'ہٹائیں', 'حذف', 'Remover', 'Rimuovi', 'Hapus'],
  'الاسم المعروض': ['Display Name', 'Nom affiché', 'Nombre visible', 'Anzeigename', 'Görünen Ad', 'Отображаемое имя', '显示名称', '表示名', '표시 이름', 'प्रदर्शन नाम', 'ظاہری نام', 'نام نمایشی', 'Nome de Exibição', 'Nome Visualizzato', 'Nama Tampilan'],
  'حالة الاتصال الظاهرة': ['Online Status', 'Statut en ligne', 'Estado en línea', 'Online-Status', 'Çevrimiçi Durum', 'Статус в сети', '在线状态', 'オンライン状態', '온라인 상태', 'ऑनलाइन स्थिति', 'آن لائن حالت', 'وضعیت آنلاین', 'Status Online', 'Stato Online', 'Status Online'],
  'الصفة الأدبية': ['Literary Role', 'Rôle littéraire', 'Rol literario', 'Rolle', 'Edebi Rol', 'Литературная роль', '文学身份', '役割', '역할', 'साहित्यिक भूमिका', 'ادبی حیثیت', 'نقش ادبی', 'Papel Literário', 'Ruolo', 'Peran'],
  'التصنيف المفضل': ['Favorite Genre', 'Genre préféré', 'Género favorito', 'Lieblingsgenre', 'Favori Tür', 'Любимый жанр', '偏好类型', '好きなジャンル', '선호 장르', 'पसंदीदा शैली', 'پسندیدہ صنف', 'ژانر مورد علاقه', 'Gênero Favorito', 'Genere Preferito', 'Genre Favorit'],
  'النبذة التعريفية': ['Bio', 'Biographie', 'Biografía', 'Biografie', 'Biyografi', 'О себе', '个人简介', '自己紹介', '소개', 'परिचय', 'تعارف', 'بیوگرافی', 'Biografia', 'Biografia', 'Bio'],
  'إظهار التاج الذهبي فوق الصورة الشخصية': ['Show Golden Crown on Avatar', 'Afficher la couronne dorée', 'Mostrar corona dorada', 'Goldene Krone anzeigen', 'Altın Tacı Göster', 'Показать золотую корону', '显示金色皇冠', '金色の王冠を表示', '황금 왕관 표시', 'सुनहरा ताज दिखाएं', 'سنہرا تاج دکھائیں', 'نمایش تاج طلایی', 'Mostrar Coroa Dourada', 'Mostra Corona d’Oro', 'Tampilkan Mahkota Emas'],
  'الحسابات المسجلة والتبديل السلس': ['Saved Accounts & Switcher', 'Comptes enregistrés', 'Cuentas guardadas', 'Gespeicherte Konten', 'Kayıtlı Hesaplar', 'Сохраненные аккаунты', '已保存的账户与切换', '保存済みアカウント', '저장된 계정 및 전환', 'सहेजे गए खाते', 'محفوظ اکاؤنٹس', 'حساب‌های ذخیره‌شده', 'Contas Salvas', 'Account Salvati', 'Akun Tersimpan'],
  '+ إضافة حساب جديد': ['+ Add New Account', '+ Ajouter un compte', '+ Añadir cuenta', '+ Konto hinzufügen', '+ Hesap Ekle', '+ Добавить аккаунт', '+ 添加新账户', '+ アカウント追加', '+ 계정 추가', '+ नया खाता जोड़ें', '+ نیا اکاؤنٹ شامل کریں', '+ افزودن حساب جدید', '+ Adicionar Conta', '+ Aggiungi Account', '+ Tambah Akun'],
  'إضافة حساب آخر': ['Add Another Account', 'Ajouter un compte', 'Añadir otra cuenta', 'Weiteres Konto', 'Başka Hesap Ekle', 'Добавить аккаунт', '添加其他账户', '別アカウント追加', '다른 계정 추가', 'अन्य खाता जोड़ें', 'دوسرا اکاؤنٹ شامل کریں', 'افزودن حساب دیگر', 'Adicionar Outra Conta', 'Aggiungi Altro Account', 'Tambah Akun Lain'],
  'تسجيل الخروج': ['Log Out', 'Déconnexion', 'Cerrar sesión', 'Abmelden', 'Çıkış Yap', 'Выйти', '退出登录', 'ログアウト', '로그아웃', 'लॉग आउट', 'لاگ آؤٹ', 'خروج', 'Sair', 'Esci', 'Keluar'],
  'تبديل': ['Switch', 'Changer', 'Cambiar', 'Wechseln', 'Geç', 'Сменить', '切换', '切替', '전환', 'बदलें', 'بدلیں', 'تغییر', 'Trocar', 'Cambia', 'Ganti'],
  '• نشط الآن': ['• Active now', '• Actif', '• Activo', '• Aktiv', '• Aktif', '• Активен', '• 当前活跃', '• 使用中', '• 활성', '• सक्रिय', '• فعال', '• فعال', '• Ativo', '• Attivo', '• Aktif'],
  'الملف الشخصي': ['Profile', 'Profil', 'Perfil', 'Profil', 'Profil', 'Профиль', '个人资料', 'プロフィール', '프로필', 'प्रोफ़ाइल', 'پروفائل', 'پروفایل', 'Perfil', 'Profilo', 'Profil'],

  // PWA Install App
  'تثبيت التطبيق': ['Install App', 'Installer l’app', 'Instalar app', 'App installieren', 'Uygulamayı Yükle', 'Установить приложение', '安装应用', 'アプリをインストール', '앱 설치', 'ऐप इंस्टॉल करें', 'ایپ انسٹال کریں', 'نصب برنامه', 'Instalar App', 'Installa App', 'Instal Aplikasi'],
  'تثبيت': ['Install', 'Installer', 'Instalar', 'Installieren', 'Yükle', 'Установить', '安装', 'インストール', '설치', 'इंस्टॉल', 'انسٹال', 'نصب', 'Instalar', 'Installa', 'Instal'],
  'مثبّت ✓': ['Installed ✓', 'Installée ✓', 'Instalada ✓', 'Installiert ✓', 'Yüklü ✓', 'Установлено ✓', '已安装 ✓', 'インストール済 ✓', '설치됨 ✓', 'इंस्टॉल ✓', 'انسٹال ✓', 'نصب شد ✓', 'Instalado ✓', 'Installata ✓', 'Terinstal ✓'],
  'حسناً، فهمت': ['Got it', 'Compris', 'Entendido', 'Verstanden', 'Anladım', 'Понятно', '知道了', 'わかりました', '확인', 'समझ गया', 'سمجھ گیا', 'متوجه شدم', 'Entendi', 'Ho capito', 'Mengerti'],

  // Language Picker Section
  'اختر لغة التطبيق من جميع لغات العالم': ['Choose App Language (All World Languages)', 'Choisir la langue (Toutes les langues)', 'Elegir idioma (Todos los idiomas)', 'Sprache wählen (Alle Weltsprachen)', 'Uygulama Dilini Seçin', 'Выберите язык приложения', '选择应用语言（全球语言）', 'アプリの言語を選択（世界の言語）', '앱 언어 선택 (세계 언어)', 'ऐप की भाषा चुनें', 'ایپ کی زبان منتخب کریں', 'زبان برنامه را انتخاب کنید', 'Escolha o Idioma', 'Scegli la Lingua', 'Pilih Bahasa Aplikasi'],
  'اللغات الأكثر استخداماً': ['Popular Languages', 'Langues populaires', 'Idiomas populares', 'Beliebte Sprachen', 'Popüler Diller', 'Популярные языки', '常用语言', '人気の言語', '인기 언어', 'लोकप्रिय भाषाएँ', 'مقبول زبانیں', 'زبان‌های محبوب', 'Idiomas Populares', 'Lingue Popolari', 'Bahasa Populer'],
  'جميع لغات العالم': ['All World Languages', 'Toutes les langues du monde', 'Todos los idiomas del mundo', 'Alle Weltsprachen', 'Tüm Dünya Dilleri', 'Все языки мира', '所有世界语言', '世界の全言語', '전 세계 모든 언어', 'विश्व की सभी भाषाएँ', 'دنیا کی تمام زبانیں', 'همه زبان‌های جهان', 'Todos os Idiomas', 'Tutte le Lingue', 'Semua Bahasa Dunia'],
  'ابحث عن أي لغة بالعربية أو الإنجليزية أو اسمها الأصلي...': ['Search any language by name or code...', 'Rechercher une langue...', 'Buscar cualquier idioma...', 'Sprache suchen...', 'Herhangi bir dili ara...', 'Поиск языка...', '按名称或代码搜索语言...', '言語名やコードで検索...', '언어 이름 또는 코드 검색...', 'किसी भी भाषा को खोजें...', 'کوئی بھی زبان تلاش کریں...', 'جستجوی هر زبان...', 'Pesquisar idioma...', 'Cerca una lingua...', 'Cari bahasa...'],
  'اتجاه الواجهة': ['Layout Direction', 'Sens de l’interface', 'Dirección', 'Textrichtung', 'Yön', 'Направление', '界面方向', '表示方向', '레이아웃 방향', 'दिशा', 'سمت', 'جهت رابط', 'Direção', 'Direzione', 'Arah Tata Letak'],
  'تلقائي حسب اللغة': ['Auto by language', 'Auto', 'Automático', 'Automatisch', 'Otomatik', 'Авто', '随语言自动', '自動', '자동', 'स्वतः', 'خودکار', 'خودکار', 'Automático', 'Automatico', 'Otomatis'],
  'من اليمين لليسار (RTL)': ['Right to Left (RTL)', 'Droite à gauche (RTL)', 'Derecha a izquierda (RTL)', 'Rechts nach links (RTL)', 'Sağdan sola (RTL)', 'Справа налево (RTL)', '从右到左 (RTL)', '右から左 (RTL)', '오른쪽에서 왼쪽 (RTL)', 'दाएँ से बाएँ (RTL)', 'دائیں سے بائیں (RTL)', 'راست به چپ (RTL)', 'Direita para esquerda (RTL)', 'Destra a sinistra (RTL)', 'Kanan ke kiri (RTL)'],
  'من اليسار لليمين (LTR)': ['Left to Right (LTR)', 'Gauche à droite (LTR)', 'Izquierda a derecha (LTR)', 'Links nach rechts (LTR)', 'Soldan sağa (LTR)', 'Слева направо (LTR)', '从左到右 (LTR)', '左から右 (LTR)', '왼쪽에서 오른쪽 (LTR)', 'बाएँ से दाएँ (LTR)', 'بائیں سے دائیں (LTR)', 'چپ به راست (LTR)', 'Esquerda para direita (LTR)', 'Sinistra a destra (LTR)', 'Kiri ke kanan (LTR)'],
  'العودة للعربية الأصلية': ['Reset to Arabic', 'Revenir en arabe', 'Volver al árabe', 'Zurück zu Arabisch', 'Arapçaya Dön', 'Вернуться к арабскому', '恢复阿拉伯语', 'アラビア語に戻す', '아랍어로 복원', 'अरबी पर लौटें', 'عربی پر واپس جائیں', 'بازگشت به عربی', 'Voltar ao Árabe', 'Torna all’Arabo', 'Kembali ke Arab'],
  'مسح ذاكرة الترجمة': ['Clear Translation Cache', 'Vider le cache', 'Limpiar caché', 'Cache leeren', 'Önbelleği Temizle', 'Очистить кэш', '清除翻译缓存', '翻訳キャッシュ削除', '번역 캐시 지우기', 'कैश साफ़ करें', 'ترجمہ کیش صاف کریں', 'پاک‌سازی حافظه ترجمه', 'Limpar Cache', 'Svuota Cache', 'Hapus Cache'],
  'تغيير اللغة': ['Change Language', 'Changer la langue', 'Cambiar idioma', 'Sprache ändern', 'Dil Değiştir', 'Сменить язык', '更改语言', '言語を変更', '언어 변경', 'भाषा बदलें', 'زبان تبدیل کریں', 'تغییر زبان', 'Mudar Idioma', 'Cambia Lingua', 'Ganti Bahasa'],

  // Common Buttons
  'حفظ': ['Save', 'Enregistrer', 'Guardar', 'Speichern', 'Kaydet', 'Сохранить', '保存', '保存', '저장', 'सहेजें', 'محفوظ کریں', 'ذخیره', 'Salvar', 'Salva', 'Simpan'],
  'إلغاء': ['Cancel', 'Annuler', 'Cancelar', 'Abbrechen', 'İptal', 'Отмена', '取消', 'キャンセル', '취소', 'रद्द करें', 'منسوخ کریں', 'لغو', 'Cancelar', 'Annulla', 'Batal'],
  'إغلاق': ['Close', 'Fermer', 'Cerrar', 'Schließen', 'Kapat', 'Закрыть', '关闭', '閉じる', '닫기', 'बंद करें', 'بند کریں', 'بستن', 'Fechar', 'Chiudi', 'Tutup'],
  'بحث': ['Search', 'Rechercher', 'Buscar', 'Suchen', 'Ara', 'Поиск', '搜索', '検索', '검색', 'खोजें', 'تلاش کریں', 'جستجو', 'Buscar', 'Cerca', 'Cari'],
  'تصدير': ['Export', 'Exporter', 'Exportar', 'Exportieren', 'Dışa Aktar', 'Экспорт', '导出', 'エクスポート', '내보내기', 'निर्यात', 'برآمد', 'خروجی', 'Exportar', 'Esporta', 'Ekspor'],
  'استيراد': ['Import', 'Importer', 'Importar', 'Importieren', 'İçe Aktar', 'Импорт', '导入', 'インポート', '가져오기', 'आयात', 'درآمد', 'ورودی', 'Importar', 'Importa', 'Impor'],
  'تأكيد': ['Confirm', 'Confirmer', 'Confirmar', 'Bestätigen', 'Onayla', 'Подтвердить', '确认', '確認', '확인', 'पुष्टि करें', 'تصدیق کریں', 'تأیید', 'Confirmar', 'Conferma', 'Konfirmasi'],
  'تطبيق': ['Apply', 'Appliquer', 'Aplicar', 'Anwenden', 'Uygula', 'Применить', '应用', '適用', '적용', 'लागू करें', 'لاگو کریں', 'اعمال', 'Aplicar', 'Applica', 'Terapkan'],
  'حذف': ['Delete', 'Supprimer', 'Eliminar', 'Löschen', 'Sil', 'Удалить', '删除', '削除', '삭제', 'हटाएं', 'حذف کریں', 'حذف', 'Excluir', 'Elimina', 'Hapus'],
  'تعديل': ['Edit', 'Modifier', 'Editar', 'Bearbeiten', 'Düzenle', 'Изменить', '编辑', '編集', '편집', 'संपादित करें', 'ترمیم', 'ویرایش', 'Editar', 'Modifica', 'Edit'],
  'تحديث': ['Refresh', 'Actualiser', 'Actualizar', 'Aktualisieren', 'Yenile', 'Обновить', '刷新', '更新', '새로고침', 'ताज़ा करें', 'تازہ کریں', 'تازه‌سازی', 'Atualizar', 'Aggiorna', 'Segarkan'],
  'نسخ': ['Copy', 'Copier', 'Copiar', 'Kopieren', 'Kopyala', 'Копировать', '复制', 'コピー', '복사', 'कॉपी करें', 'کاپی', 'کپی', 'Copiar', 'Copia', 'Salin'],
  'قفل التطبيق الآن': ['Lock App Now', 'Verrouiller', 'Bloquear ahora', 'Jetzt sperren', 'Şimdi Kilitle', 'Заблокировать', '立即锁定', '今すぐロック', '지금 잠금', 'अभी लॉक करें', 'ابھی لاک کریں', 'قفل فوری', 'Bloquear Agora', 'Blocca Ora', 'Kunci Sekarang'],
};

const LANG_INDEX_MAP = new Map<string, number>();
DICT_LANGS.forEach((code, idx) => {
  LANG_INDEX_MAP.set(code.toLowerCase(), idx);
  LANG_INDEX_MAP.set(code.split('-')[0].toLowerCase(), idx);
});

export function lookupBuiltInTranslation(
  langCode: string,
  arabicText: string
): string | null {
  const norm = langCode.trim().toLowerCase();
  if (norm === 'ar' || norm.startsWith('ar-')) return arabicText;

  let idx = LANG_INDEX_MAP.get(norm);
  if (idx === undefined) {
    idx = LANG_INDEX_MAP.get(norm.split('-')[0]);
  }
  if (idx === undefined) return null;

  const entry = RAW_ENTRIES[arabicText];
  if (!entry) return null;
  return entry[idx] ?? null;
}

/**
 * Helper for explicit localized strings in components where instant UI rendering matters.
 */
export function tUI(langCode: string | undefined, arabicText: string): string {
  if (!langCode || langCode === 'ar' || langCode.startsWith('ar-')) {
    return arabicText;
  }
  return lookupBuiltInTranslation(langCode, arabicText) ?? arabicText;
}
