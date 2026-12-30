/* ==========================================================================
   MELKINO — data.js
   Local property dataset used by the search results page (/properties/search/)
   and the property details pages (/properties/<id>/).
   --------------------------------------------------------------------------
   Single local source of truth for the search page: filtering, sorting,
   pagination, counts, chips and the map markers are all computed from this
   array plus the filters found in the URL. Nothing is hardcoded in the
   markup and no network request is made.

   Units
     price → billion toman (sale price; deposit for rent listings)
     rent  → million toman per month (rent listings only)
     area  → square meters
     year  → Persian (Solar Hijri) build year — 1404 is the current year
     days  → how many days ago the listing was published (0 = today)
     score → "relevance" weight used by the مرتبط‌ترین sort
     map   → approximate marker position [left%, top%] on the sample map
   ========================================================================== */
(function (global) {
  "use strict";

  var CITIES = [
    { id: "tehran", label: "تهران" },
    { id: "karaj", label: "کرج" },
    { id: "mashhad", label: "مشهد" },
    { id: "isfahan", label: "اصفهان" },
    { id: "shiraz", label: "شیراز" },
    { id: "north", label: "شمال کشور" }
  ];

  var TYPES = [
    { id: "apartment", label: "آپارتمان" },
    { id: "villa", label: "خانه و ویلا" },
    { id: "land", label: "زمین و کلنگی" },
    { id: "office", label: "دفتر کار" },
    { id: "shop", label: "مغازه" },
    { id: "commercial", label: "واحد تجاری" },
    { id: "warehouse", label: "انبار" },
    { id: "other", label: "سایر" }
  ];

  var DEALS = [
    { id: "buy", label: "خرید" },
    { id: "rent", label: "رهن و اجاره" },
    { id: "presale", label: "پیش‌فروش" },
    { id: "partnership", label: "مشارکت در ساخت" }
  ];

  var STATUSES = [
    { id: "ready", label: "آماده تحویل" },
    { id: "building", label: "در حال ساخت" },
    { id: "unfinished", label: "کلیدنخورده" },
    { id: "renovated", label: "بازسازی‌شده" }
  ];

  var AMENITIES = [
    { id: "elevator", label: "آسانسور" },
    { id: "parking", label: "پارکینگ" },
    { id: "storage", label: "انباری" },
    { id: "balcony", label: "بالکن" },
    { id: "pool", label: "استخر" },
    { id: "sauna", label: "سونا" },
    { id: "jacuzzi", label: "جکوزی" },
    { id: "security", label: "نگهبانی" },
    { id: "lobby", label: "لابی" },
    { id: "smart", label: "سیستم هوشمند" }
  ];

  var FEATURES = [
    { id: "with_photos", label: "فقط آگهی‌های دارای تصویر" },
    { id: "with_video", label: "فقط آگهی‌های دارای ویدئو" },
    { id: "complete", label: "فقط آگهی‌های دارای اطلاعات کامل" }
  ];

  var YEAR_BUCKETS = [
    { id: "new", label: "نوساز" },
    { id: "5", label: "تا ۵ سال" },
    { id: "5-10", label: "۵ تا ۱۰ سال" },
    { id: "10-20", label: "۱۰ تا ۲۰ سال" },
    { id: "20+", label: "بالای ۲۰ سال" }
  ];

  var BEDROOM_OPTIONS = [
    { id: "0", label: "بدون اتاق" },
    { id: "1", label: "۱ اتاق" },
    { id: "2", label: "۲ اتاق" },
    { id: "3", label: "۳ اتاق" },
    { id: "4", label: "۴ اتاق" },
    { id: "5", label: "۵ اتاق و بیشتر" }
  ];

  var PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function toPersian(value) {
    return String(value).replace(/\d/g, function (digit) {
      return PERSIAN_DIGITS[Number(digit)];
    });
  }

  /* Publication date: today is ۱۴۰۴/۱۰/۰۸, listings go back day by day. */
  function buildDate(days) {
    var day = 8 - days;
    var month = 10;
    if (day <= 0) {
      month = 9;
      day = 30 + day;
    }
    var monthText = month < 10 ? "۰" + month : String(month);
    var dayText = day < 10 ? "۰" + day : String(day);
    return "۱۴۰۴/" + toPersian(monthText) + "/" + toPersian(dayText);
  }

  function buildDateLabel(days) {
    if (days <= 0) return "امروز";
    if (days === 1) return "دیروز";
    return toPersian(days) + " روز پیش";
  }

  /* ------------------------------------------------------------------------
     Property detail fields — consumed by /properties/<id>/
     Every listing gets its own gallery, description, building specification
     and advertiser record; nothing is shared between two listings.
     ------------------------------------------------------------------------ */

  /* Sample photo pool for the property gallery. Six photographs come with the
     Property Details design, the rest are the site's existing property photos. */
  var GALLERY = [
    { src: "detail_1.webp", caption: "پذیرایی دلباز با پنجره‌های قدی" },
    { src: "detail_2.webp", caption: "آشپزخانه مدرن با جزیره سنگ تراورتن" },
    { src: "detail_3.webp", caption: "اتاق خواب مستر با نور طبیعی" },
    { src: "detail_4.webp", caption: "سرویس بهداشتی با متریال سنگ طبیعی" },
    { src: "detail_5.webp", caption: "تراس و بالکن با چشم‌انداز شهر و کوهستان" },
    { src: "detail_6.webp", caption: "تراس پشت‌بام با آتش‌کده در غروب" },
    { src: "image_1.webp", caption: "نمای بیرونی ملک" },
    { src: "image_2.webp", caption: "نمای بیرونی ساختمان" },
    { src: "image_3.webp", caption: "ویلای لوکس با محوطه‌سازی" },
    { src: "image_4.webp", caption: "نشیمن دلباز با چشم‌انداز شهری" },
    { src: "image_5.webp", caption: "فضای داخلی ملک" },
    { src: "image_6.webp", caption: "ویلای دوبلکس در نوشهر" },
    { src: "image_7.webp", caption: "نمای ساختمان و محوطه" },
    { src: "image_8.webp", caption: "فضای داخلی با نور طبیعی" },
    { src: "image_9.webp", caption: "نمای بیرونی ساختمان" },
    { src: "image_10.webp", caption: "فضای داخلی ساختمان" },
    { src: "image_11.webp", caption: "ناهارخوری و نشیمن با بالکن" },
    { src: "image_12.webp", caption: "مغازه تجاری با ویترین" }
  ];

  var NEARBY = [
    { icon: "storefront", label: "مراکز خرید" },
    { icon: "local-hospital", label: "مراکز درمانی" },
    { icon: "school", label: "مدارس" },
    { icon: "directions-bus", label: "حمل‌ونقل عمومی" },
    { icon: "park", label: "پارک‌ها" }
  ];

  var CITY_LABELS = {};
  CITIES.forEach(function (city) {
    CITY_LABELS[city.id] = city.label;
  });

  function cityLabel(cityId) {
    return CITY_LABELS[cityId] || cityId;
  }

  /* Five photos per listing, rotated through the pool by listing index and a
     per-listing stride so every property opens its own gallery. The first
     listing (index 0) reproduces the Stitch design's five coordinated photos. */
  function galleryFor(index) {
    var count = 4 + ((index + 1) % 2); /* 5 photos for listing 0, 4 for the next one */
    var offset = (index * 5) % GALLERY.length;
    var stride = 1 + (index % 5);
    var out = [];
    for (var i = 0; i < count; i++) {
      var item = GALLERY[(offset + i * stride) % GALLERY.length];
      if (out.indexOf(item) === -1) out.push(item);
    }
    return out;
  }

  function bathroomsFor(raw) {
    if (raw.type === "land" || raw.type === "warehouse" || raw.type === "other") return 0;
    if (raw.type === "shop" || raw.type === "commercial" || raw.type === "office") return 1;
    var bedrooms = raw.bedrooms || 0;
    if (bedrooms <= 2) return 1;
    if (bedrooms === 3) return 2;
    return 3;
  }

  function buildingFloorsFor(raw, index) {
    switch (raw.type) {
      case "apartment":
        return 8 + (index % 5);
      case "office":
        return 4 + (index % 8);
      case "commercial":
        return 2 + (index % 4);
      case "shop":
        return 1 + (index % 3);
      case "villa":
        return index % 2 === 0 ? 2 : 3;
      default:
        return 1;
    }
  }

  function floorFor(raw, index, total) {
    if (raw.type === "land" || raw.type === "warehouse" || raw.type === "other") return 1;
    if (raw.type === "villa") return index % 2 === 0 ? 1 : 2;
    return ((index * 3 + 4) % total) + 1;
  }

  function descriptionFor(raw) {
    var city = cityLabel(raw.city);
    var area = toPersian(raw.area) + " متر";
    if (raw.type === "apartment") {
      return {
        text:
          "این واحد در یکی از موقعیت‌های مطلوب " + raw.neighborhood + " قرار گرفته و با طراحی مدرن، نورگیری مناسب و متریال باکیفیت، گزینه‌ای مناسب برای افرادی است که به دنبال فضایی آرام و خوش‌ساخت هستند. طراحی داخلی منظم، آشپزخانه مجهز و دسترسی مناسب به امکانات شهری از ویژگی‌های این ملک است.",
        more:
          "پذیرایی دلباز با پنجره‌های قدی رو به جنوب، بالکن قابل چیدمان با چشم‌انداز شهری، خواب مستر مجزا با کلوزت استاندارد و دو پارکینگ سندی کنار هم از دیگر مزایای این واحد مسکونی است. ساختمان دارای لابی مبله و نگهبانی مقیم بوده و مشاعات آن با سنگ طبیعی اجرا شده است."
      };
    }
    if (raw.type === "villa") {
      return {
        text:
          "این ویلا در محله " + raw.neighborhood + " شهر " + city + " با متراژ " + area + " قرار دارد و برای زندگی آرام در دل طبیعت یا سکونت خانوادگی مناسب است. پلان باز، نورگیری مناسب و دسترسی آسان به امکانات شهری از ویژگی‌های این ملک است.",
        more:
          "ویلا دارای حیاط مستقل، نشیمن دلباز، آشپزخانه مجهز و اتاق‌خواب‌های متعدد است. محوطه‌سازی و نورپردازی بیرونی، این ملک را برای استفاده خانوادگی و سرمایه‌گذاری مناسب کرده است."
      };
    }
    if (raw.type === "land") {
      return {
        text:
          "این زمین در محله " + raw.neighborhood + " شهر " + city + " با مساحت " + area + " قرار دارد و برای ساخت‌وساز یا سرمایه‌گذاری بلندمدت مناسب است. دسترسی مناسب به خیابان‌های اصلی و امکانات شهری از مزایای آن است.",
        more:
          "زمین مورد نظر در بافت شهری قرار گرفته و با توجه به موقعیت قرارگیری، گزینه‌ای مناسب برای احداث ساختمان مسکونی یا تجاری محسوب می‌شود."
      };
    }
    if (raw.type === "office") {
      return {
        text:
          "این واحد اداری در محله " + raw.neighborhood + " شهر " + city + " با متراژ " + area + " قرار دارد و برای دفتر کار، شرکت‌های نوپا یا شعبه سازمانی مناسب است. دسترسی آسان به معابر اصلی و امکانات اداری ساختمان از ویژگی‌های این ملک است.",
        more:
          "واحد دارای پلان باز، اتاق مدیریت، سالن جلسات و سرویس‌های بهداشتی مستقل است و با امکان تجهیز سریع برای استقرار تیم‌های کاری مناسب خواهد بود."
      };
    }
    if (raw.type === "shop" || raw.type === "commercial") {
      return {
        text:
          "این واحد تجاری در محله " + raw.neighborhood + " شهر " + city + " با مساحت " + area + " قرار دارد و برای کسب‌وکارهای خرده‌فروشی، فروشگاهی یا خدماتی مناسب است. تردد مناسب و دسترسی آسان به مشتری از مزایای آن است.",
        more:
          "ملک دارای ویترین بزرگ، برق و گاز مستقل و امکان نورپردازی داخلی بوده و برای انواع فعالیت‌های تجاری قابل استفاده است."
      };
    }
    if (raw.type === "warehouse") {
      return {
        text:
          "این انبار در محله " + raw.neighborhood + " شهر " + city + " با مساحت " + area + " قرار دارد و برای نگهداری کالا و تجهیزات مناسب است. دسترسی آسان به جاده‌های اصلی و امکان بارگیری سریع از مزایای آن است.",
        more:
          "فضای داخلی به صورت سالن باز طراحی شده و امکان چیدمان قفسه و تجهیزات انبار در آن وجود دارد."
      };
    }
    return {
      text:
        "این ملک در محله " + raw.neighborhood + " شهر " + city + " با متراژ " + area + " قرار دارد و برای کاربردهای متنوع قابل استفاده است. موقعیت مکانی مناسب و دسترسی آسان به امکانات شهری از ویژگی‌های این ملک است.",
      more:
        "توضیحات تکمیلی درباره نوع کاربری، شرایط تحویل و مدارک ملک در جلسه بازدید حضوری ارائه می‌شود."
    };
  }

  function buildingFor(raw, index) {
    var total = buildingFloorsFor(raw, index);
    var rows = [];
    if (raw.type === "apartment" || raw.type === "office" || raw.type === "commercial" || raw.type === "shop") {
      rows.push(["تعداد طبقات", toPersian(total) + " طبقه"]);
      rows.push(["تعداد واحدها", toPersian(total * 2) + " واحد (" + toPersian(2) + " واحدی)"]);
      rows.push(["نوع سازه", "بتنی مدرن"]);
      rows.push(["نمای ساختمان", "سنگ تراورتن و چوب"]);
      rows.push(["سیستم گرمایش", "داکت اسپلیت و پکیج"]);
      rows.push(["سیستم سرمایش", "داکت اسپلیت"]);
      rows.push(["وضعیت مشاعات", "تمیز و نوساز"]);
      rows.push(["وضعیت پارکینگ", toPersian(2) + " پارکینگ سندی"]);
    } else if (raw.type === "villa") {
      rows.push(["تعداد طبقات", toPersian(total) + " طبقه"]);
      rows.push(["تعداد واحدها", "ویلای مستقل"]);
      rows.push(["نوع سازه", "اسکلت بتنی"]);
      rows.push(["نمای ساختمان", "سنگ و چوب"]);
      rows.push(["سیستم گرمایش", "پکیج و رادیاتور"]);
      rows.push(["سیستم سرمایش", "اسپلیت"]);
      rows.push(["وضعیت مشاعات", "حیاط و محوطه اختصاصی"]);
      rows.push(["وضعیت پارکینگ", "پارکینگ سرپوشیده"]);
    } else if (raw.type === "land") {
      rows.push(["کاربری", "مسکونی و تجاری"]);
      rows.push(["نوع سازه", "ساخت‌وساز جدید"]);
      rows.push(["دسترسی", "خیابان اصلی"]);
      rows.push(["حداکثر طبقات مجاز", "۴ طبقه"]);
      rows.push(["وضعیت مشاعات", "زمین خالی"]);
      rows.push(["وضعیت پارکینگ", "بر اساس طرح ساختمان"]);
    } else {
      rows.push(["تعداد طبقات", "۱ طبقه"]);
      rows.push(["نوع سازه", "فلزی"]);
      rows.push(["دسترسی", "دسترسی مناسب برای بارگیری"]);
      rows.push(["وضعیت مشاعات", "فضای اختصاصی"]);
      rows.push(["وضعیت پارکینگ", "بدون پارکینگ"]);
    }
    return rows;
  }

  function advertiserFor(index) {
    if (index % 3 === 2) {
      return { name: "مالک ملک", role: "مالک", online: false, phone: "۰۲۱-۰۰۰۰۰۰۰۰" };
    }
    return { name: "مشاور املاک ملکینو", role: "مشاور املاک", online: true, phone: "۰۲۱-۰۰۰۰۰۰۰۰" };
  }

  function makeListing(raw, index) {
    var total = buildingFloorsFor(raw, index);
    var description = descriptionFor(raw);
    return {
      id: raw.id,
      title: raw.title,
      city: raw.city,
      neighborhood: raw.neighborhood,
      type: raw.type,
      deal: raw.deal,
      price: raw.price,
      rent: raw.rent || null,
      area: raw.area,
      bedrooms: raw.bedrooms,
      year: raw.year,
      status: raw.status,
      amenities: raw.amenities || [],
      photos: raw.photos || 0,
      video: raw.video === true,
      complete: raw.complete !== false,
      badge: raw.badge || "",
      badgeStyle: raw.badgeStyle || "neutral",
      image: raw.image,
      days: raw.days,
      score: raw.score,
      map: raw.map || [50, 50],
      date: buildDate(raw.days),
      dateLabel: buildDateLabel(raw.days),
      /* --- property details --- */
      listingCode: "MLK-" + toPersian(String(140382 + index * 11)),
      bathrooms: bathroomsFor(raw),
      floor: floorFor(raw, index, total),
      buildingFloors: total,
      description: description.text,
      descriptionMore: description.more,
      advertiser: advertiserFor(index),
      locationText: cityLabel(raw.city) + " • " + raw.neighborhood + " (موقعیت تقریبی)",
      gallery: galleryFor(index),
      building: buildingFor(raw, index),
      nearby: NEARBY
    };
  }

  var LISTINGS = [
    /* ------------------------------ تهران — خرید ------------------------------ */
    {
      id: "p01", title: "آپارتمان مدرن در زعفرانیه", city: "tehran", neighborhood: "زعفرانیه",
      type: "apartment", deal: "buy", price: 28, area: 180, bedrooms: 3, year: 1403, status: "ready",
      amenities: ["elevator", "parking", "storage", "balcony"], photos: 8, video: true, complete: true,
      badge: "منتخب ملکینو", badgeStyle: "accent", image: "image_2.webp", days: 0, score: 10, map: [76, 22]
    },
    {
      id: "p02", title: "آپارتمان نوساز در سعادت‌آباد", city: "tehran", neighborhood: "سعادت‌آباد",
      type: "apartment", deal: "buy", price: 19, area: 140, bedrooms: 2, year: 1404, status: "ready",
      amenities: ["elevator", "parking", "balcony"], photos: 6, video: true, complete: true,
      badge: "نوساز", badgeStyle: "primary", image: "image_4.webp", days: 1, score: 9, map: [16, 26]
    },
    {
      id: "p03", title: "پنت‌هاوس لوکس در الهیه", city: "tehran", neighborhood: "الهیه",
      type: "apartment", deal: "buy", price: 45, area: 250, bedrooms: 5, year: 1402, status: "ready",
      amenities: ["elevator", "parking", "storage", "balcony", "security", "lobby"], photos: 12, video: true, complete: true,
      badge: "پنت‌هاوس ویژه", badgeStyle: "accent", image: "image_1.webp", days: 2, score: 9, map: [56, 32]
    },
    {
      id: "p04", title: "آپارتمان خوش‌نقشه در پاسداران", city: "tehran", neighborhood: "پاسداران",
      type: "apartment", deal: "buy", price: 15, area: 120, bedrooms: 2, year: 1401, status: "ready",
      amenities: ["elevator", "parking", "storage"], photos: 5, video: false, complete: true,
      badge: "خوش‌نقشه", badgeStyle: "neutral", image: "image_7.webp", days: 3, score: 8, map: [74, 56]
    },
    {
      id: "p05", title: "آپارتمان بازسازی‌شده در جردن", city: "tehran", neighborhood: "جردن",
      type: "apartment", deal: "buy", price: 22, area: 160, bedrooms: 3, year: 1403, status: "renovated",
      amenities: ["elevator", "parking", "storage", "balcony", "security"], photos: 7, video: true, complete: true,
      badge: "بازسازی‌شده", badgeStyle: "neutral", image: "image_12.webp", days: 4, score: 8, map: [60, 42]
    },
    {
      id: "p06", title: "آپارتمان خوش‌نقشه در نیاوران", city: "tehran", neighborhood: "نیاوران",
      type: "apartment", deal: "buy", price: 21, area: 165, bedrooms: 3, year: 1399, status: "ready",
      amenities: ["elevator", "parking", "storage", "balcony", "security"], photos: 6, video: true, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_11.webp", days: 5, score: 8, map: [45, 12]
    },
    {
      id: "p07", title: "آپارتمان تک‌خواب در ونک", city: "tehran", neighborhood: "ونک",
      type: "apartment", deal: "buy", price: 12, area: 95, bedrooms: 1, year: 1398, status: "ready",
      amenities: ["elevator", "parking"], photos: 4, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_5.webp", days: 6, score: 6, map: [41, 55]
    },
    {
      id: "p08", title: "آپارتمان در شهرک غرب", city: "tehran", neighborhood: "شهرک غرب",
      type: "apartment", deal: "buy", price: 9, area: 85, bedrooms: 2, year: 1397, status: "ready",
      amenities: ["elevator", "parking", "storage"], photos: 5, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_10.webp", days: 7, score: 6, map: [10, 60]
    },
    {
      id: "p09", title: "آپارتمان در پونک", city: "tehran", neighborhood: "پونک",
      type: "apartment", deal: "buy", price: 7.5, area: 75, bedrooms: 1, year: 1396, status: "ready",
      amenities: ["elevator", "parking"], photos: 4, video: false, complete: false,
      badge: "", badgeStyle: "neutral", image: "image_9.webp", days: 8, score: 5, map: [8, 72]
    },
    {
      id: "p10", title: "آپارتمان در جنت‌آباد", city: "tehran", neighborhood: "جنت‌آباد",
      type: "apartment", deal: "buy", price: 6, area: 90, bedrooms: 2, year: 1395, status: "ready",
      amenities: ["elevator", "parking"], photos: 5, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_8.webp", days: 9, score: 5, map: [20, 80]
    },
    {
      id: "p11", title: "آپارتمان در یوسف‌آباد", city: "tehran", neighborhood: "یوسف‌آباد",
      type: "apartment", deal: "buy", price: 11, area: 105, bedrooms: 2, year: 1402, status: "ready",
      amenities: ["elevator", "parking", "storage", "balcony"], photos: 6, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_7.webp", days: 10, score: 6, map: [28, 52]
    },
    {
      id: "p12", title: "آپارتمان لوکس در الهیه", city: "tehran", neighborhood: "الهیه",
      type: "apartment", deal: "buy", price: 38, area: 185, bedrooms: 3, year: 1401, status: "ready",
      amenities: ["elevator", "parking", "storage", "balcony", "security", "lobby", "pool"], photos: 9, video: true, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_1.webp", days: 11, score: 7, map: [60, 28]
    },
    {
      id: "p13", title: "آپارتمان نوساز در سعادت‌آباد", city: "tehran", neighborhood: "سعادت‌آباد",
      type: "apartment", deal: "buy", price: 30, area: 175, bedrooms: 3, year: 1404, status: "ready",
      amenities: ["elevator", "parking", "storage", "balcony", "smart"], photos: 8, video: true, complete: true,
      badge: "نوساز", badgeStyle: "primary", image: "image_4.webp", days: 12, score: 7, map: [18, 22]
    },
    {
      id: "p14", title: "آپارتمان دوخواب در زعفرانیه", city: "tehran", neighborhood: "زعفرانیه",
      type: "apartment", deal: "buy", price: 26, area: 150, bedrooms: 2, year: 1400, status: "ready",
      amenities: ["elevator", "parking", "storage"], photos: 6, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_2.webp", days: 13, score: 6, map: [78, 30]
    },
    {
      id: "p15", title: "آپارتمان سه‌خواب در سعادت‌آباد", city: "tehran", neighborhood: "سعادت‌آباد",
      type: "apartment", deal: "buy", price: 24, area: 160, bedrooms: 3, year: 1403, status: "ready",
      amenities: ["elevator", "parking", "storage", "balcony"], photos: 7, video: true, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_4.webp", days: 14, score: 6, map: [14, 34]
    },
    {
      id: "p16", title: "آپارتمان در ونک", city: "tehran", neighborhood: "ونک",
      type: "apartment", deal: "buy", price: 20, area: 130, bedrooms: 3, year: 1400, status: "ready",
      amenities: ["elevator", "parking", "storage"], photos: 6, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_5.webp", days: 15, score: 5, map: [36, 48]
    },

    /* --------------------------- تهران — سایر کاربری‌ها --------------------------- */
    {
      id: "p17", title: "ویلای حیاط‌دار در شهرک غرب", city: "tehran", neighborhood: "شهرک غرب",
      type: "villa", deal: "buy", price: 32, area: 280, bedrooms: 4, year: 1402, status: "ready",
      amenities: ["parking", "storage", "balcony", "pool", "security", "lobby"], photos: 10, video: true, complete: true,
      badge: "منتخب ملکینو", badgeStyle: "accent", image: "image_6.webp", days: 16, score: 7, map: [12, 44]
    },
    {
      id: "p18", title: "ویلای حیاط‌دار در کن", city: "tehran", neighborhood: "کن",
      type: "villa", deal: "buy", price: 14, area: 220, bedrooms: 3, year: 1399, status: "ready",
      amenities: ["parking", "storage", "balcony"], photos: 7, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_6.webp", days: 17, score: 5, map: [6, 54]
    },
    {
      id: "p19", title: "واحد اداری در ونک", city: "tehran", neighborhood: "ونک",
      type: "office", deal: "buy", price: 12, area: 110, bedrooms: 0, year: 1401, status: "ready",
      amenities: ["elevator", "parking", "lobby"], photos: 5, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_5.webp", days: 18, score: 6, map: [44, 58]
    },
    {
      id: "p20", title: "دفتر کار در سعادت‌آباد", city: "tehran", neighborhood: "سعادت‌آباد",
      type: "office", deal: "buy", price: 16, area: 95, bedrooms: 0, year: 1400, status: "ready",
      amenities: ["elevator", "parking", "lobby", "security"], photos: 6, video: true, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_10.webp", days: 19, score: 5, map: [22, 30]
    },
    {
      id: "p21", title: "مغازه تجاری در جردن", city: "tehran", neighborhood: "جردن",
      type: "shop", deal: "buy", price: 25, area: 65, bedrooms: 0, year: 1402, status: "ready",
      amenities: ["storage"], photos: 5, video: false, complete: true,
      badge: "تجاری", badgeStyle: "neutral", image: "image_12.webp", days: 6, score: 6, map: [58, 48]
    },
    {
      id: "p22", title: "مغازه تجاری در نارمک", city: "tehran", neighborhood: "نارمک",
      type: "shop", deal: "buy", price: 8, area: 45, bedrooms: 0, year: 1394, status: "ready",
      amenities: ["storage"], photos: 4, video: false, complete: false,
      badge: "", badgeStyle: "neutral", image: "image_8.webp", days: 20, score: 4, map: [35, 88]
    },
    {
      id: "p23", title: "واحد تجاری در پاسداران", city: "tehran", neighborhood: "پاسداران",
      type: "commercial", deal: "buy", price: 30, area: 120, bedrooms: 0, year: 1401, status: "ready",
      amenities: ["elevator", "parking", "lobby", "security"], photos: 6, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_7.webp", days: 21, score: 5, map: [70, 60]
    },
    {
      id: "p24", title: "انبار در شهرک غرب", city: "tehran", neighborhood: "شهرک غرب",
      type: "warehouse", deal: "buy", price: 9, area: 200, bedrooms: 0, year: 1396, status: "ready",
      amenities: ["parking"], photos: 4, video: false, complete: false,
      badge: "", badgeStyle: "neutral", image: "image_8.webp", days: 22, score: 3, map: [16, 52]
    },
    {
      id: "p25", title: "زمین کلنگی در نارمک", city: "tehran", neighborhood: "نارمک",
      type: "land", deal: "buy", price: 10, area: 150, bedrooms: 0, year: 0, status: "unfinished",
      amenities: [], photos: 3, video: false, complete: false,
      badge: "", badgeStyle: "neutral", image: "image_9.webp", days: 23, score: 3, map: [40, 90]
    },

    /* ----------------------------- تهران — رهن و اجاره ----------------------------- */
    {
      id: "p26", title: "آپارتمان ۱۱۰ متری در ونک", city: "tehran", neighborhood: "ونک",
      type: "apartment", deal: "rent", price: 2, rent: 25, area: 110, bedrooms: 2, year: 1400, status: "ready",
      amenities: ["elevator", "parking", "storage"], photos: 6, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_5.webp", days: 5, score: 6, map: [38, 50]
    },
    {
      id: "p27", title: "آپارتمان نوساز در سعادت‌آباد", city: "tehran", neighborhood: "سعادت‌آباد",
      type: "apartment", deal: "rent", price: 3, rent: 40, area: 130, bedrooms: 2, year: 1403, status: "ready",
      amenities: ["elevator", "parking", "storage", "balcony"], photos: 7, video: true, complete: true,
      badge: "نوساز", badgeStyle: "primary", image: "image_4.webp", days: 8, score: 6, map: [20, 28]
    },
    {
      id: "p28", title: "آپارتمان دوخواب در پاسداران", city: "tehran", neighborhood: "پاسداران",
      type: "apartment", deal: "rent", price: 1.5, rent: 22, area: 85, bedrooms: 2, year: 1398, status: "ready",
      amenities: ["elevator", "parking"], photos: 5, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_7.webp", days: 10, score: 5, map: [72, 52]
    },
    {
      id: "p29", title: "آپارتمان تک‌خواب در یوسف‌آباد", city: "tehran", neighborhood: "یوسف‌آباد",
      type: "apartment", deal: "rent", price: 0.8, rent: 14, area: 55, bedrooms: 1, year: 1399, status: "ready",
      amenities: ["elevator", "parking"], photos: 4, video: false, complete: false,
      badge: "", badgeStyle: "neutral", image: "image_9.webp", days: 12, score: 4, map: [30, 68]
    },
    {
      id: "p30", title: "آپارتمان سه‌خواب در شهرک غرب", city: "tehran", neighborhood: "شهرک غرب",
      type: "apartment", deal: "rent", price: 2.5, rent: 35, area: 120, bedrooms: 3, year: 1402, status: "ready",
      amenities: ["elevator", "parking", "storage", "security"], photos: 6, video: true, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_10.webp", days: 14, score: 5, map: [14, 56]
    },

    /* ----------------------------- تهران — پیش‌فروش ----------------------------- */
    {
      id: "p31", title: "پیش‌فروش پروژه در سعادت‌آباد", city: "tehran", neighborhood: "سعادت‌آباد",
      type: "apartment", deal: "presale", price: 30, area: 150, bedrooms: 3, year: 1405, status: "building",
      amenities: ["elevator", "parking", "lobby", "security", "pool"], photos: 6, video: true, complete: true,
      badge: "پیش‌فروش", badgeStyle: "accent", image: "image_4.webp", days: 7, score: 7, map: [24, 24]
    },
    {
      id: "p32", title: "پیش‌فروش واحد اداری در ونک", city: "tehran", neighborhood: "ونک",
      type: "office", deal: "presale", price: 18, area: 90, bedrooms: 0, year: 1405, status: "building",
      amenities: ["elevator", "parking", "lobby"], photos: 4, video: false, complete: true,
      badge: "پیش‌فروش", badgeStyle: "accent", image: "image_5.webp", days: 11, score: 5, map: [42, 52]
    },

    /* --------------------------- تهران — مشارکت در ساخت --------------------------- */
    {
      id: "p33", title: "مشارکت در ساخت زمین در نارمک", city: "tehran", neighborhood: "نارمک",
      type: "land", deal: "partnership", price: 12, area: 200, bedrooms: 0, year: 0, status: "building",
      amenities: [], photos: 3, video: false, complete: false,
      badge: "مشارکت", badgeStyle: "accent", image: "image_8.webp", days: 13, score: 4, map: [32, 86]
    },
    {
      id: "p34", title: "مشارکت در ساخت پروژه در شهرک غرب", city: "tehran", neighborhood: "شهرک غرب",
      type: "apartment", deal: "partnership", price: 20, area: 180, bedrooms: 3, year: 1405, status: "building",
      amenities: ["elevator", "parking", "lobby", "security"], photos: 5, video: false, complete: true,
      badge: "مشارکت", badgeStyle: "accent", image: "image_10.webp", days: 16, score: 4, map: [18, 62]
    },

    /* --------------------------------- کرج --------------------------------- */
    {
      id: "p35", title: "آپارتمان در عظیمیه", city: "karaj", neighborhood: "عظیمیه",
      type: "apartment", deal: "buy", price: 8.5, area: 120, bedrooms: 2, year: 1402, status: "ready",
      amenities: ["elevator", "parking", "storage"], photos: 6, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_3.webp", days: 9, score: 6, map: [40, 58]
    },
    {
      id: "p36", title: "ویلای لوکس در کردان", city: "karaj", neighborhood: "کردان",
      type: "villa", deal: "buy", price: 18, area: 350, bedrooms: 5, year: 1402, status: "ready",
      amenities: ["parking", "pool", "balcony", "security"], photos: 9, video: true, complete: true,
      badge: "منتخب ملکینو", badgeStyle: "accent", image: "image_3.webp", days: 3, score: 8, map: [52, 64]
    },
    {
      id: "p37", title: "آپارتمان در مهرشهر", city: "karaj", neighborhood: "مهرشهر",
      type: "apartment", deal: "buy", price: 4, area: 85, bedrooms: 2, year: 1398, status: "ready",
      amenities: ["elevator", "parking"], photos: 5, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_8.webp", days: 15, score: 4, map: [30, 70]
    },
    {
      id: "p38", title: "آپارتمان در گوهردشت", city: "karaj", neighborhood: "گوهردشت",
      type: "apartment", deal: "rent", price: 0.5, rent: 8, area: 75, bedrooms: 2, year: 1396, status: "ready",
      amenities: ["elevator", "parking"], photos: 4, video: false, complete: false,
      badge: "", badgeStyle: "neutral", image: "image_8.webp", days: 18, score: 3, map: [36, 78]
    },

    /* -------------------------------- مشهد -------------------------------- */
    {
      id: "p39", title: "آپارتمان در وکیل‌آباد", city: "mashhad", neighborhood: "وکیل‌آباد",
      type: "apartment", deal: "buy", price: 6, area: 110, bedrooms: 2, year: 1403, status: "ready",
      amenities: ["elevator", "parking", "storage"], photos: 6, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_4.webp", days: 10, score: 5, map: [44, 40]
    },
    {
      id: "p40", title: "آپارتمان در هاشمیه", city: "mashhad", neighborhood: "هاشمیه",
      type: "apartment", deal: "buy", price: 9, area: 140, bedrooms: 3, year: 1402, status: "ready",
      amenities: ["elevator", "parking", "storage", "balcony"], photos: 7, video: true, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_10.webp", days: 13, score: 5, map: [50, 46]
    },
    {
      id: "p41", title: "دفتر کار در بلوار وکیل‌آباد", city: "mashhad", neighborhood: "وکیل‌آباد",
      type: "office", deal: "buy", price: 5, area: 80, bedrooms: 0, year: 1400, status: "ready",
      amenities: ["elevator", "parking", "lobby"], photos: 4, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_5.webp", days: 17, score: 4, map: [40, 34]
    },
    {
      id: "p42", title: "مغازه تجاری در احمدآباد", city: "mashhad", neighborhood: "احمدآباد",
      type: "shop", deal: "buy", price: 12, area: 90, bedrooms: 0, year: 1401, status: "ready",
      amenities: ["storage"], photos: 5, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_12.webp", days: 19, score: 4, map: [48, 52]
    },

    /* -------------------------------- اصفهان -------------------------------- */
    {
      id: "p43", title: "آپارتمان در مرداویج", city: "isfahan", neighborhood: "مرداویج",
      type: "apartment", deal: "buy", price: 7, area: 120, bedrooms: 2, year: 1403, status: "ready",
      amenities: ["elevator", "parking", "storage"], photos: 6, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_10.webp", days: 11, score: 5, map: [46, 44]
    },
    {
      id: "p44", title: "ویلای حیاط‌دار در ناژوان", city: "isfahan", neighborhood: "ناژوان",
      type: "villa", deal: "buy", price: 15, area: 300, bedrooms: 5, year: 1402, status: "ready",
      amenities: ["parking", "pool", "balcony", "storage", "security"], photos: 8, video: true, complete: true,
      badge: "منتخب ملکینو", badgeStyle: "accent", image: "image_6.webp", days: 6, score: 6, map: [38, 38]
    },
    {
      id: "p45", title: "مغازه تجاری در چهارباغ", city: "isfahan", neighborhood: "چهارباغ",
      type: "shop", deal: "buy", price: 11, area: 70, bedrooms: 0, year: 1399, status: "ready",
      amenities: ["storage"], photos: 4, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_12.webp", days: 20, score: 4, map: [52, 48]
    },

    /* -------------------------------- شیراز -------------------------------- */
    {
      id: "p46", title: "آپارتمان در فرهنگ‌شهر", city: "shiraz", neighborhood: "فرهنگ‌شهر",
      type: "apartment", deal: "buy", price: 5, area: 100, bedrooms: 2, year: 1403, status: "ready",
      amenities: ["elevator", "parking"], photos: 5, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_9.webp", days: 12, score: 4, map: [42, 42]
    },
    {
      id: "p47", title: "آپارتمان در معالی‌آباد", city: "shiraz", neighborhood: "معالی‌آباد",
      type: "apartment", deal: "buy", price: 8, area: 130, bedrooms: 3, year: 1402, status: "ready",
      amenities: ["elevator", "parking", "storage", "balcony"], photos: 7, video: true, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_9.webp", days: 14, score: 5, map: [48, 48]
    },
    {
      id: "p48", title: "ویلای حیاط‌دار در صدرا", city: "shiraz", neighborhood: "صدرا",
      type: "villa", deal: "buy", price: 9, area: 240, bedrooms: 3, year: 1400, status: "ready",
      amenities: ["parking", "balcony", "storage"], photos: 6, video: false, complete: true,
      badge: "", badgeStyle: "neutral", image: "image_6.webp", days: 21, score: 4, map: [40, 52]
    },
    {
      id: "p49", title: "سوله و انبار در آفتاب", city: "tehran", neighborhood: "آفتاب",
      type: "other", deal: "buy", price: 7, area: 320, bedrooms: 0, year: 1395, status: "ready",
      amenities: ["parking"], photos: 4, video: false, complete: false,
      badge: "", badgeStyle: "neutral", image: "image_8.webp", days: 24, score: 3, map: [10, 84]
    },
    /* ------------------------------ شمال کشور ------------------------------ */
    {
      id: "p50", title: "ویلای دوبلکس در نوشهر", city: "north", neighborhood: "نوشهر",
      type: "villa", deal: "buy", price: 14.5, area: 280, bedrooms: 4, year: 1403, status: "ready",
      amenities: ["parking", "balcony", "pool"], photos: 7, video: false, complete: true,
      badge: "ویلا • نوساز", badgeStyle: "neutral", image: "image_6.webp", days: 2, score: 7, map: [50, 50]
    }
  ].map(makeListing);

  function findListing(id) {
    if (!id) return null;
    for (var i = 0; i < LISTINGS.length; i++) {
      if (LISTINGS[i].id === id) return LISTINGS[i];
    }
    return null;
  }

  global.MelkinoData = {
    cities: CITIES,
    types: TYPES,
    deals: DEALS,
    statuses: STATUSES,
    amenities: AMENITIES,
    features: FEATURES,
    yearBuckets: YEAR_BUCKETS,
    bedroomOptions: BEDROOM_OPTIONS,
    galleryPool: GALLERY,
    nearby: NEARBY,
    cityLabel: cityLabel,
    findListing: findListing,
    listings: LISTINGS
  };
})(window);