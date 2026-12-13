// ⚠ TEMPLATE LEGAL TEXTS — review them with a lawyer / accountant before going live.
// The Hebrew version is the binding one; the other languages are translations for convenience.
// Placeholders in {braces} are filled from Admin → Settings.

import type { Locale } from "./config";

export type LegalPage = "terms" | "privacy" | "shipping" | "accessibility";
type Section = { h?: string; p?: string[]; ul?: string[] };
export const LEGAL_UPDATED = "2026-12-13";

const he: Record<LegalPage, Section[]> = {
  terms: [
    { p: ["ברוכים הבאים לאתר {storeName} (\"האתר\"), המופעל על ידי {businessName} (מס' עוסק/ח.פ {businessId}) (\"העסק\"). השימוש באתר וביצוע רכישות בו כפופים לתקנון זה. התקנון מנוסח בלשון זכר מטעמי נוחות בלבד ומתייחס לכל המגדרים. הנוסח העברי של התקנון הוא הנוסח המחייב."] },
    { h: "1. כללי", p: ["רכישה באתר מותרת לבגירים מעל גיל 18 המחזיקים באמצעי תשלום תקף, בישראל ומחוצה לה.", "העסק רשאי לעדכן את התקנון מעת לעת. הנוסח המחייב הוא הנוסח המופיע באתר במועד ביצוע ההזמנה."] },
    { h: "2. מוצרים ומחירים", p: ["כל המחירים באתר נקובים בשקלים חדשים (₪) וכוללים מע\"מ כחוק. דמי המשלוח מחושבים לפי היעד ומשקל החבילה ומוצגים בקופה לפני התשלום.", "בתשלום בכרטיס שהונפק מחוץ לישראל, ההמרה למטבע אחר נעשית על ידי חברת האשראי של הלקוח, וייתכנו עמלות המרה מצדה.", "התמונות באתר להמחשה בלבד. ייתכנו הבדלים קלים בגוון או במראה בין התמונה למוצר בפועל.", "במקרה של טעות סופר בולטת במחיר או בתיאור מוצר, העסק רשאי לבטל את ההזמנה ולהשיב ללקוח את מלוא הסכום ששולם."] },
    { h: "3. ביצוע הזמנה ותשלום", p: ["התשלום מתבצע בכרטיס אשראי, בארנק דיגיטלי או ב-PayPal, בעמוד תשלום מאובטח של חברת סליקה מורשית או של PayPal. פרטי אמצעי התשלום אינם נשמרים במערכות העסק.", "ההזמנה תיחשב כמאושרת רק לאחר קבלת אישור התשלום. אישור הזמנה יישלח לכתובת האימייל שהוזנה.", "העסק רשאי שלא לאשר הזמנה, בין היתר במקרה של חוסר במלאי, חשד להונאה, פרטים שגויים או יעד שאין אליו משלוח. במקרה כזה יוחזר כל סכום שנגבה."] },
    { h: "4. משלוחים, מכס ומיסים", p: ["פרטים מלאים על זמני ועלויות משלוח מופיעים בעמוד \"משלוחים והחזרות\".", "בהזמנות למשלוח מחוץ לישראל, הלקוח אחראי לתשלום מכס, מיסי יבוא ועמלות הנגבים במדינת היעד, ככל שיחולו."] },
    { h: "5. ביטול עסקה והחזרות", p: ["ביטול עסקה ייעשה בהתאם לחוק הגנת הצרכן, התשמ\"א-1981 ותקנות הגנת הצרכן (ביטול עסקה), התשע\"א-2010. פרטים מלאים בעמוד \"משלוחים והחזרות\"."] },
    { h: "6. אחריות", p: ["העסק לא יישא באחריות לנזק עקיף או תוצאתי הנובע משימוש במוצרים שלא בהתאם להוראות השימוש.", "העסק אינו אחראי לעיכובים הנובעים מכוח עליון, לרבות שביתות, מצב ביטחוני, עיכובי מכס או תקלות אצל חברות הדואר והשילוח."] },
    { h: "7. קניין רוחני", p: ["כל התכנים באתר, לרבות תמונות, טקסטים, עיצוב ולוגו, הם קניינו של העסק ואין להעתיקם או לעשות בהם שימוש ללא אישור בכתב."] },
    { h: "8. סמכות שיפוט", p: ["על תקנון זה יחולו דיני מדינת ישראל. סמכות השיפוט הבלעדית נתונה לבתי המשפט המוסמכים בישראל."] },
    { h: "9. יצירת קשר", p: ["{businessName} · {address} · טלפון: {phone} · אימייל: {email}"] },
  ],
  privacy: [
    { p: ["{businessName} (\"העסק\") מכבד את פרטיותך. מדיניות זו מסבירה איזה מידע נאסף באתר {storeName}, כיצד הוא משמש ומהן זכויותיך, בהתאם לחוק הגנת הפרטיות, התשמ\"א-1981 ותקנותיו."] },
    { h: "איזה מידע אנו אוספים", ul: ["פרטים שמסרת בעת הזמנה או הרשמה: שם, אימייל, טלפון וכתובת למשלוח.", "פרטי ההזמנות שביצעת באתר.", "הודעות שנשלחו דרך טופס יצירת הקשר.", "מידע טכני בסיסי (כגון כתובת IP) לצורכי אבטחה ומניעת הונאות."] },
    { h: "פרטי תשלום", p: ["פרטי אמצעי התשלום מוזנים ישירות בעמוד המאובטח של חברת הסליקה או של PayPal (העומדים בתקן PCI-DSS) ואינם מגיעים לשרתי העסק ואינם נשמרים בהם."] },
    { h: "מטרות השימוש במידע", ul: ["טיפול בהזמנות, משלוחים ושירות לקוחות.", "שליחת אישורי הזמנה ועדכונים על מצב ההזמנה והמשלוח.", "אבטחת האתר ומניעת שימוש לרעה.", "עמידה בדרישות החוק (כגון הנהלת חשבונות והצהרות מכס)."] },
    { h: "העברת מידע לצדדים שלישיים", p: ["המידע מועבר רק לגורמים הדרושים לביצוע השירות: חברת הסליקה, PayPal, דואר ישראל וגופי הדואר במדינת היעד, ספקי אחסון ודיוור אלקטרוני, ושירות השלמת כתובות (מבוסס OpenStreetMap) המקבל את הטקסט שמוקלד בשדה הרחוב. חלק מספקים אלה עשויים לאחסן מידע מחוץ לישראל, בכפוף להגנות מתאימות. איננו מוכרים מידע אישי לאף גורם."] },
    { h: "עוגיות ואחסון מקומי", p: ["האתר משתמש בעוגייה חיונית לשמירת ההתחברות לחשבון, ובאחסון המקומי בדפדפן לשמירת סל הקניות. איננו משתמשים בעוגיות פרסום."] },
    { h: "אבטחת מידע", p: ["אנו נוקטים אמצעי אבטחה מקובלים, לרבות הצפנת התקשורת (HTTPS), הצפנת סיסמאות, הגבלת ניסיונות התחברות, אימות דו-שלבי לממשק הניהול והרשאות גישה מוגבלות. עם זאת, אין אפשרות להבטיח הגנה מוחלטת."] },
    { h: "הזכויות שלך", p: ["באפשרותך לעיין במידע השמור עליך, לבקש לתקנו או למחקו (בכפוף לחובות שמירת מידע על פי דין), ולבקש להסירך מרשימות דיוור. לפניות: {email}."] },
  ],
  shipping: [
    { h: "משלוחים", p: ["ההזמנות נשלחות מישראל באמצעות דואר ישראל, לכל הארץ ולרוב מדינות העולם. הזמנות נשלחות בתוך 1–3 ימי עסקים ממועד אישור התשלום.", "עלות המשלוח מחושבת לפי מדינת היעד ומשקל החבילה ומוצגת בסל ובקופה לפני התשלום. זמני ההגעה המוצגים הם הערכה של דואר ישראל ואינם מחייבים.", "לכל משלוח נשלח מספר מעקב באימייל, ככל ששיטת המשלוח כוללת מעקב.", "בהזמנות לחו\"ל ייתכנו מכס ומיסי יבוא במדינת היעד, שאינם כלולים במחיר ובאחריות הלקוח. חבילה שהלקוח סירב לקבל או שלא נאספה תוחזר, ועלויות המשלוח לא יוחזרו."] },
    { h: "ביטול עסקה", p: ["בהתאם לחוק הגנת הצרכן, ניתן לבטל עסקה בתוך 14 ימים מיום קבלת המוצר או מיום קבלת מסמך פרטי העסקה — המאוחר מביניהם, באמצעות פנייה בכתב לאימייל {email} או בטלפון {phone}.", "בביטול עסקה (שלא בשל פגם או אי-התאמה) ייגבו דמי ביטול בשיעור של 5% ממחיר העסקה או 100 ₪ — הנמוך מביניהם. המוצר יוחזר באריזתו המקורית וללא שימוש. עלות ההחזרה, לרבות משלוח מחו\"ל, תחול על הלקוח.", "אזרח ותיק (מעל גיל 65), אדם עם מוגבלות ועולה חדש (עד 5 שנים מעלייתו) רשאים לבטל בתוך 4 חודשים, אם העסקה כללה שיחה בין העוסק לצרכן, בכפוף לתנאי החוק.", "ביטול בשל פגם או אי-התאמה — ללא דמי ביטול, והעסק יישא בעלות ההחזרה.", "ההחזר הכספי יבוצע לאמצעי התשלום המקורי בתוך 14 ימים מקבלת הודעת הביטול (והמוצר)."] },
    { h: "מוצרים שאינם ניתנים להחזרה", ul: ["מוצרים שיוצרו או הותאמו במיוחד לבקשת הלקוח.", "מוצרים פסידים.", "מוצרים שנפגעו או שנעשה בהם שימוש.", "מוצרי היגיינה וקוסמטיקה שאריזתם נפתחה — ככל שהחוק מתיר."] },
  ],
  accessibility: [
    { p: ["אנו ב-{storeName} רואים חשיבות רבה במתן שירות שוויוני לכלל הלקוחות, ופועלים להנגשת האתר בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות, התשנ\"ח-1998, ולתקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע\"ג-2013."] },
    { h: "רמת הנגישות", p: ["האתר הותאם במידת האפשר לדרישות התקן הישראלי ת\"י 5568, המבוסס על הנחיות WCAG 2.0 ברמה AA."] },
    { h: "התאמות שבוצעו באתר", ul: ["מבנה סמנטי עם כותרות, אזורי ניווט ותוויות לשדות טפסים.", "אפשרות ניווט מלאה באמצעות המקלדת, כולל קישור \"דילוג לתוכן הראשי\" וסימון מיקוד ברור.", "טקסט חלופי לתמונות מוצרים.", "ניגודיות צבעים מספקת וגופן קריא.", "תמיכה בהגדלת טקסט בדפדפן ותצוגה מותאמת לנייד.", "תמיכה בעברית (מימין לשמאל), באנגלית, בספרדית וברוסית.", "תאימות לקוראי מסך נפוצים."] },
    { h: "הסדרי נגישות בעסק", p: ["לפרטים על הסדרי נגישות בשירות, ניתן לפנות לרכז/ת הנגישות."] },
    { h: "נתקלתם בבעיה?", p: ["אם נתקלתם בקושי בגלישה באתר, נשמח לשמוע ולתקן. רכז/ת נגישות: {accessibilityContact}. אימייל: {email}, טלפון: {phone}."] },
  ],
};

const en: Record<LegalPage, Section[]> = {
  terms: [
    { p: ["Welcome to {storeName} (the \"Site\"), operated by {businessName} (business ID {businessId}) (the \"Business\"). Use of the Site and purchases made on it are subject to these terms. This is a translation; the Hebrew version is binding."] },
    { h: "1. General", p: ["Purchases are available to adults aged 18+ holding a valid means of payment, in Israel and abroad.", "The Business may update these terms from time to time. The binding version is the one published on the Site at the time of the order."] },
    { h: "2. Products and prices", p: ["All prices are in New Israeli Shekels (₪) and include Israeli VAT. Shipping is calculated by destination and package weight and shown at checkout before payment.", "When paying with a card issued outside Israel, currency conversion is performed by your card issuer, which may charge conversion fees.", "Images are for illustration; slight differences in color or appearance may occur.", "In case of an obvious typographical error in price or description, the Business may cancel the order and fully refund any amount paid."] },
    { h: "3. Orders and payment", p: ["Payment is made by card, digital wallet or PayPal on a licensed payment provider's or PayPal's secure page. Payment details are never stored by the Business.", "An order is confirmed only after the payment is approved. A confirmation will be emailed to you.", "The Business may decline an order, e.g. due to lack of stock, suspected fraud, incorrect details or a destination we can't ship to; any amount charged will be refunded."] },
    { h: "4. Shipping, customs and taxes", p: ["Full details on delivery times and costs are on the \"Shipping & returns\" page.", "For orders shipped outside Israel, the customer is responsible for any customs duties, import taxes and fees charged in the destination country."] },
    { h: "5. Cancellation and returns", p: ["Cancellations are handled according to the Israeli Consumer Protection Law, 5741-1981 and the Consumer Protection (Cancellation of Transaction) Regulations, 5771-2010. See \"Shipping & returns\"."] },
    { h: "6. Liability", p: ["The Business is not liable for indirect or consequential damages arising from use of products contrary to their instructions.", "The Business is not responsible for delays caused by force majeure, including strikes, security situations, customs delays or postal/carrier failures."] },
    { h: "7. Intellectual property", p: ["All Site content, including images, text, design and logo, belongs to the Business and may not be copied without written permission."] },
    { h: "8. Jurisdiction", p: ["These terms are governed by the laws of the State of Israel; the competent Israeli courts have exclusive jurisdiction."] },
    { h: "9. Contact", p: ["{businessName} · {address} · Phone: {phone} · Email: {email}"] },
  ],
  privacy: [
    { p: ["{businessName} (the \"Business\") respects your privacy. This policy explains what information {storeName} collects, how it is used and your rights under the Israeli Protection of Privacy Law, 5741-1981."] },
    { h: "Information we collect", ul: ["Details you provide when ordering or registering: name, email, phone and shipping address.", "Your order history.", "Messages sent via the contact form.", "Basic technical data (e.g. IP address) for security and fraud prevention."] },
    { h: "Payment details", p: ["Payment details are entered directly on the PCI-DSS compliant page of the payment provider or PayPal; they never reach or get stored on our servers."] },
    { h: "How we use information", ul: ["Processing orders, deliveries and customer service.", "Sending order confirmations and order/shipping updates.", "Securing the Site and preventing abuse.", "Meeting legal requirements (e.g. bookkeeping and customs declarations)."] },
    { h: "Sharing", p: ["Information is shared only with parties needed to provide the service: the payment provider, PayPal, Israel Post and the postal service of the destination country, hosting and email providers, and an address-lookup service (based on OpenStreetMap) that receives what you type in the street field. Some may store data outside Israel with appropriate safeguards. We never sell personal data."] },
    { h: "Cookies and local storage", p: ["The Site uses an essential cookie to keep you logged in and browser local storage for the shopping cart. We do not use advertising cookies."] },
    { h: "Security", p: ["We use standard security measures including encrypted connections (HTTPS), password hashing, login rate limiting, two-step verification for the admin panel and restricted access. No method is 100% secure."] },
    { h: "Your rights", p: ["You may request to review, correct or delete your information (subject to legal retention duties) and to unsubscribe from mailing lists. Contact: {email}."] },
  ],
  shipping: [
    { h: "Shipping", p: ["Orders are shipped from Israel with Israel Post, across Israel and to most countries worldwide. Orders ship within 1–3 business days of payment approval.", "Shipping cost is calculated from the destination country and package weight and shown in the cart and at checkout before payment. Delivery times shown are Israel Post estimates and are not guaranteed.", "We email you a tracking number for every shipment whose method includes tracking.", "International orders may be subject to customs duties and import taxes in the destination country; these are not included in the price and are the customer's responsibility. Packages refused or not collected are returned, and shipping costs are not refunded."] },
    { h: "Cancellation", p: ["Under the Israeli Consumer Protection Law you may cancel within 14 days from receiving the product or the transaction details document, whichever is later, by writing to {email} or calling {phone}.", "For cancellations not due to a defect, a cancellation fee of 5% of the price or ₪100, whichever is lower, applies. Items must be returned unused in original packaging; return shipping (including from abroad) is at the customer's expense.", "Senior citizens (65+), people with disabilities and new immigrants (within 5 years) may cancel within 4 months if the transaction included a conversation with the business, subject to the law.", "Cancellation due to a defect or mismatch carries no fee, and we cover the return cost.", "Refunds are issued to the original payment method within 14 days of receiving the cancellation notice (and the product)."] },
    { h: "Non-returnable items", ul: ["Custom-made or personalized items.", "Perishable goods.", "Damaged or used items.", "Hygiene and cosmetic items whose packaging was opened, as permitted by law."] },
  ],
  accessibility: [
    { p: ["{storeName} is committed to providing equal service to all customers and works to make the Site accessible under the Israeli Equal Rights for Persons with Disabilities Law, 5758-1998 and its Service Accessibility Regulations, 5773-2013."] },
    { h: "Accessibility level", p: ["The Site was adapted, as far as possible, to Israeli Standard SI 5568, based on WCAG 2.0 level AA."] },
    { h: "What we did", ul: ["Semantic structure with headings, landmarks and labeled form fields.", "Full keyboard navigation, including a \"Skip to main content\" link and a clear focus indicator.", "Alternative text for product images.", "Sufficient color contrast and readable fonts.", "Browser text zoom support and a mobile-friendly layout.", "Hebrew (right-to-left), English, Spanish and Russian.", "Compatibility with common screen readers."] },
    { h: "Service accessibility", p: ["For information about accessibility arrangements in our service, contact our accessibility coordinator."] },
    { h: "Found a problem?", p: ["If you encounter any difficulty, please let us know and we'll fix it. Accessibility coordinator: {accessibilityContact}. Email: {email}, phone: {phone}."] },
  ],
};

const es: Record<LegalPage, Section[]> = {
  terms: [
    { p: ["Bienvenida/o a {storeName} (el \"Sitio\"), operado por {businessName} (n.º de empresa {businessId}) (el \"Negocio\"). El uso del Sitio y las compras realizadas en él están sujetos a estos términos. Esta es una traducción; la versión hebrea es la vinculante."] },
    { h: "1. General", p: ["Pueden comprar en el Sitio personas mayores de 18 años con un medio de pago válido, en Israel y en el extranjero.", "El Negocio puede actualizar estos términos. La versión vinculante es la publicada en el Sitio en el momento del pedido."] },
    { h: "2. Productos y precios", p: ["Todos los precios están en nuevos séqueles israelíes (₪) e incluyen el IVA israelí. El envío se calcula según el destino y el peso del paquete y se muestra antes del pago.", "Al pagar con una tarjeta emitida fuera de Israel, la conversión de moneda la realiza tu banco, que puede cobrar comisiones.", "Las imágenes son ilustrativas; puede haber ligeras diferencias de color o aspecto.", "En caso de un error tipográfico evidente en el precio o la descripción, el Negocio puede cancelar el pedido y reembolsar íntegramente lo pagado."] },
    { h: "3. Pedidos y pago", p: ["El pago se realiza con tarjeta, monedero digital o PayPal en la página segura de un proveedor de pagos autorizado o de PayPal. El Negocio nunca guarda los datos de pago.", "El pedido se confirma solo cuando se aprueba el pago. Recibirás una confirmación por email.", "El Negocio puede rechazar un pedido, p. ej. por falta de stock, sospecha de fraude, datos incorrectos o un destino al que no enviamos; cualquier importe cobrado será reembolsado."] },
    { h: "4. Envío, aduanas e impuestos", p: ["Los detalles sobre plazos y costes de envío están en la página \"Envíos y devoluciones\".", "En los pedidos enviados fuera de Israel, el cliente es responsable de los aranceles, impuestos de importación y tasas del país de destino."] },
    { h: "5. Cancelación y devoluciones", p: ["Las cancelaciones se rigen por la Ley de Protección al Consumidor de Israel, 5741-1981, y su Reglamento de Cancelación de Transacciones, 5771-2010. Consulta \"Envíos y devoluciones\"."] },
    { h: "6. Responsabilidad", p: ["El Negocio no responde de daños indirectos derivados del uso de los productos en contra de sus instrucciones.", "El Negocio no responde de retrasos por fuerza mayor, incluidas huelgas, situaciones de seguridad, retrasos aduaneros o incidencias postales."] },
    { h: "7. Propiedad intelectual", p: ["Todo el contenido del Sitio, incluidas imágenes, textos, diseño y logotipo, pertenece al Negocio y no puede copiarse sin permiso por escrito."] },
    { h: "8. Jurisdicción", p: ["Estos términos se rigen por las leyes del Estado de Israel; los tribunales competentes de Israel tienen jurisdicción exclusiva."] },
    { h: "9. Contacto", p: ["{businessName} · {address} · Teléfono: {phone} · Email: {email}"] },
  ],
  privacy: [
    { p: ["{businessName} (el \"Negocio\") respeta tu privacidad. Esta política explica qué información recoge {storeName}, cómo se usa y tus derechos según la Ley de Protección de la Privacidad de Israel, 5741-1981."] },
    { h: "Qué información recogemos", ul: ["Los datos que nos das al comprar o registrarte: nombre, email, teléfono y dirección de envío.", "Tu historial de pedidos.", "Los mensajes enviados mediante el formulario de contacto.", "Datos técnicos básicos (p. ej. la dirección IP) por seguridad y para prevenir fraudes."] },
    { h: "Datos de pago", p: ["Los datos de pago se introducen directamente en la página certificada PCI-DSS del proveedor de pagos o de PayPal; nunca llegan a nuestros servidores ni se guardan en ellos."] },
    { h: "Para qué usamos la información", ul: ["Gestionar pedidos, envíos y atención al cliente.", "Enviar confirmaciones y novedades del pedido y del envío.", "Proteger el Sitio y prevenir abusos.", "Cumplir obligaciones legales (p. ej. contabilidad y declaraciones de aduanas)."] },
    { h: "Con quién la compartimos", p: ["Solo con quienes necesitamos para prestar el servicio: el proveedor de pagos, PayPal, Israel Post y el servicio postal del país de destino, y los proveedores de alojamiento y email, y un servicio de búsqueda de direcciones (basado en OpenStreetMap) que recibe lo que escribes en el campo de la calle. Algunos pueden guardar datos fuera de Israel con las garantías adecuadas. Nunca vendemos datos personales."] },
    { h: "Cookies y almacenamiento local", p: ["El Sitio usa una cookie esencial para mantener tu sesión y el almacenamiento local del navegador para el carrito. No usamos cookies publicitarias."] },
    { h: "Seguridad", p: ["Aplicamos medidas de seguridad habituales: conexiones cifradas (HTTPS), contraseñas cifradas, límite de intentos de acceso, verificación en dos pasos para la administración y acceso restringido. Ningún método es 100 % seguro."] },
    { h: "Tus derechos", p: ["Puedes pedir consultar, corregir o eliminar tus datos (salvo obligaciones legales de conservación) y darte de baja de las listas de correo. Contacto: {email}."] },
  ],
  shipping: [
    { h: "Envíos", p: ["Los pedidos se envían desde Israel con Israel Post, a todo Israel y a la mayoría de países. Salen en 1–3 días hábiles desde la aprobación del pago.", "El coste del envío se calcula según el país de destino y el peso del paquete, y se muestra en el carrito y antes del pago. Los plazos indicados son estimaciones de Israel Post y no están garantizados.", "Te enviamos por email el número de seguimiento de cada envío cuyo método lo incluya.", "Los pedidos internacionales pueden estar sujetos a aranceles e impuestos de importación en el país de destino; no están incluidos en el precio y corren por cuenta del cliente. Los paquetes rechazados o no recogidos se devuelven y los gastos de envío no se reembolsan."] },
    { h: "Cancelación", p: ["Según la Ley de Protección al Consumidor de Israel puedes cancelar en un plazo de 14 días desde que recibes el producto o el documento con los datos de la compra (lo que ocurra después), escribiendo a {email} o llamando al {phone}.", "Si la cancelación no se debe a un defecto, se cobra una tasa del 5 % del precio o 100 ₪, lo que sea menor. El producto debe devolverse sin usar y en su embalaje original; el envío de devolución (también desde el extranjero) corre por cuenta del cliente.", "Las personas mayores (65+), las personas con discapacidad y los nuevos inmigrantes (hasta 5 años) pueden cancelar en un plazo de 4 meses si la compra incluyó una conversación con el Negocio, según lo previsto en la ley.", "Si la cancelación se debe a un defecto o a una disconformidad, no hay tasa y nosotras pagamos la devolución.", "El reembolso se hace al medio de pago original en un plazo de 14 días desde que recibimos el aviso de cancelación (y el producto)."] },
    { h: "Productos sin devolución", ul: ["Productos hechos o personalizados a medida.", "Productos perecederos.", "Productos dañados o usados.", "Productos de higiene y cosmética cuyo embalaje se haya abierto, en la medida en que la ley lo permita."] },
  ],
  accessibility: [
    { p: ["En {storeName} nos comprometemos a ofrecer un servicio igualitario a todas las personas y trabajamos para que el Sitio sea accesible conforme a la Ley de Igualdad de Derechos de las Personas con Discapacidad de Israel, 5758-1998, y su reglamento de accesibilidad de servicios, 5773-2013."] },
    { h: "Nivel de accesibilidad", p: ["El Sitio se ha adaptado, en la medida de lo posible, a la norma israelí SI 5568, basada en las pautas WCAG 2.0 nivel AA."] },
    { h: "Qué hemos hecho", ul: ["Estructura semántica con encabezados, regiones y etiquetas en los formularios.", "Navegación completa con teclado, con enlace \"Saltar al contenido principal\" e indicador de foco visible.", "Texto alternativo en las imágenes de productos.", "Contraste de color suficiente y tipografía legible.", "Compatibilidad con el zoom del navegador y diseño adaptado al móvil.", "Hebreo (de derecha a izquierda), inglés, español y ruso.", "Compatibilidad con los lectores de pantalla habituales."] },
    { h: "Accesibilidad del servicio", p: ["Para información sobre los ajustes de accesibilidad de nuestro servicio, contacta con nuestra persona responsable de accesibilidad."] },
    { h: "¿Has encontrado un problema?", p: ["Si tienes alguna dificultad, avísanos y lo solucionaremos. Responsable de accesibilidad: {accessibilityContact}. Email: {email}, teléfono: {phone}."] },
  ],
};

const ru: Record<LegalPage, Section[]> = {
  terms: [
    { p: ["Добро пожаловать на сайт {storeName} («Сайт»), которым управляет {businessName} (рег. номер {businessId}) («Бизнес»). Использование Сайта и покупки на нём регулируются настоящими условиями. Это перевод; юридическую силу имеет версия на иврите."] },
    { h: "1. Общие положения", p: ["Совершать покупки могут лица старше 18 лет, имеющие действующее платёжное средство, в Израиле и за его пределами.", "Бизнес может время от времени обновлять условия. Действует версия, опубликованная на Сайте на момент заказа."] },
    { h: "2. Товары и цены", p: ["Все цены указаны в новых израильских шекелях (₪) и включают израильский НДС. Стоимость доставки рассчитывается по стране назначения и весу посылки и показывается до оплаты.", "При оплате картой, выпущенной за пределами Израиля, конвертацию валюты выполняет ваш банк, который может взимать комиссию.", "Изображения носят иллюстративный характер; возможны небольшие отличия в цвете или внешнем виде.", "В случае явной опечатки в цене или описании Бизнес вправе отменить заказ и полностью вернуть уплаченную сумму."] },
    { h: "3. Заказ и оплата", p: ["Оплата производится картой, цифровым кошельком или через PayPal на защищённой странице лицензированной платёжной системы или PayPal. Бизнес не хранит платёжные данные.", "Заказ считается подтверждённым только после одобрения платежа. Подтверждение будет отправлено вам по почте.", "Бизнес может отказать в заказе, например при отсутствии товара, подозрении на мошенничество, неверных данных или если доставка в страну невозможна; списанная сумма будет возвращена."] },
    { h: "4. Доставка, таможня и налоги", p: ["Подробная информация о сроках и стоимости доставки — на странице «Доставка и возврат».", "При доставке за пределы Израиля покупатель оплачивает таможенные пошлины, ввозные налоги и сборы страны назначения, если они применяются."] },
    { h: "5. Отмена и возврат", p: ["Отмена сделок производится в соответствии с израильским Законом о защите прав потребителей 5741-1981 и Положением об отмене сделок 5771-2010. См. «Доставка и возврат»."] },
    { h: "6. Ответственность", p: ["Бизнес не несёт ответственности за косвенный ущерб от использования товаров вопреки инструкциям.", "Бизнес не отвечает за задержки по причинам непреодолимой силы, включая забастовки, ситуацию с безопасностью, таможенные задержки или сбои почтовых служб."] },
    { h: "7. Интеллектуальная собственность", p: ["Все материалы Сайта, включая изображения, тексты, дизайн и логотип, принадлежат Бизнесу; их копирование без письменного разрешения запрещено."] },
    { h: "8. Юрисдикция", p: ["Настоящие условия регулируются законодательством Государства Израиль; исключительная подсудность — компетентные суды Израиля."] },
    { h: "9. Контакты", p: ["{businessName} · {address} · Телефон: {phone} · Эл. почта: {email}"] },
  ],
  privacy: [
    { p: ["{businessName} («Бизнес») уважает вашу конфиденциальность. Эта политика объясняет, какие данные собирает {storeName}, как они используются и каковы ваши права согласно израильскому Закону о защите частной жизни 5741-1981."] },
    { h: "Какие данные мы собираем", ul: ["Данные, которые вы указываете при заказе или регистрации: имя, эл. почта, телефон и адрес доставки.", "Историю ваших заказов.", "Сообщения, отправленные через форму обратной связи.", "Базовые технические данные (например, IP-адрес) для безопасности и защиты от мошенничества."] },
    { h: "Платёжные данные", p: ["Платёжные данные вводятся напрямую на сертифицированной по PCI-DSS странице платёжной системы или PayPal; они не попадают на наши серверы и не хранятся на них."] },
    { h: "Как мы используем данные", ul: ["Обработка заказов, доставка и поддержка клиентов.", "Отправка подтверждений и новостей о заказе и доставке.", "Защита Сайта и предотвращение злоупотреблений.", "Выполнение требований закона (например, бухгалтерия и таможенные декларации)."] },
    { h: "Передача данных", p: ["Данные передаются только тем, кто необходим для оказания услуги: платёжной системе, PayPal, почте Израиля и почтовой службе страны назначения, провайдерам хостинга и рассылок, а также сервису поиска адресов (на основе OpenStreetMap), который получает текст, вводимый в поле улицы. Некоторые из них могут хранить данные за пределами Израиля с надлежащими гарантиями. Мы никогда не продаём персональные данные."] },
    { h: "Cookie и локальное хранилище", p: ["Сайт использует необходимый cookie для сохранения входа в аккаунт и локальное хранилище браузера для корзины. Рекламные cookie мы не используем."] },
    { h: "Безопасность", p: ["Мы применяем стандартные меры защиты: шифрование соединения (HTTPS), хеширование паролей, ограничение попыток входа, двухэтапную проверку для панели управления и ограниченный доступ. Ни один метод не даёт 100 % гарантии."] },
    { h: "Ваши права", p: ["Вы можете запросить просмотр, исправление или удаление своих данных (с учётом обязательств по хранению по закону) и отписаться от рассылок. Контакт: {email}."] },
  ],
  shipping: [
    { h: "Доставка", p: ["Заказы отправляются из Израиля почтой Израиля — по всей стране и в большинство стран мира. Отправка в течение 1–3 рабочих дней после подтверждения оплаты.", "Стоимость доставки рассчитывается по стране назначения и весу посылки и показывается в корзине и до оплаты. Указанные сроки — оценка почты Израиля и не гарантируются.", "Для каждого отправления с отслеживанием мы присылаем трек-номер по эл. почте.", "Международные заказы могут облагаться таможенными пошлинами и ввозными налогами страны назначения; они не входят в цену и оплачиваются покупателем. Посылки, от которых отказались или которые не забрали, возвращаются, стоимость доставки не возмещается."] },
    { h: "Отмена заказа", p: ["Согласно израильскому Закону о защите прав потребителей вы можете отменить покупку в течение 14 дней с момента получения товара или документа с данными сделки (что наступит позже), написав на {email} или позвонив по номеру {phone}.", "При отмене не из-за брака взимается сбор в размере 5 % от цены или 100 ₪ — что меньше. Товар возвращается неиспользованным, в оригинальной упаковке; обратная пересылка (в том числе из-за границы) оплачивается покупателем.", "Пожилые люди (65+), люди с инвалидностью и новые репатрианты (до 5 лет) могут отменить покупку в течение 4 месяцев, если сделка включала разговор с продавцом, в соответствии с законом.", "При отмене из-за брака или несоответствия сбор не взимается, расходы на возврат несём мы.", "Деньги возвращаются на исходный способ оплаты в течение 14 дней после получения уведомления об отмене (и товара)."] },
    { h: "Товары, не подлежащие возврату", ul: ["Товары, изготовленные или персонализированные по заказу.", "Скоропортящиеся товары.", "Повреждённые или бывшие в употреблении товары.", "Средства гигиены и косметика со вскрытой упаковкой — в пределах, допускаемых законом."] },
  ],
  accessibility: [
    { p: ["{storeName} стремится обеспечить равный сервис для всех клиентов и делает Сайт доступным в соответствии с израильским Законом о равных правах людей с инвалидностью 5758-1998 и Положением о доступности услуг 5773-2013."] },
    { h: "Уровень доступности", p: ["Сайт по возможности адаптирован к израильскому стандарту SI 5568, основанному на рекомендациях WCAG 2.0 уровня AA."] },
    { h: "Что сделано", ul: ["Семантическая структура с заголовками, ориентирами и подписями полей форм.", "Полная навигация с клавиатуры, ссылка «Перейти к основному содержанию» и заметный индикатор фокуса.", "Альтернативный текст для изображений товаров.", "Достаточная контрастность и удобочитаемый шрифт.", "Поддержка масштабирования в браузере и мобильная версия.", "Иврит (справа налево), английский, испанский и русский языки.", "Совместимость с распространёнными программами чтения с экрана."] },
    { h: "Доступность обслуживания", p: ["Информацию о мерах доступности при обслуживании можно получить у ответственного за доступность."] },
    { h: "Нашли проблему?", p: ["Если у вас возникли трудности, сообщите нам — мы всё исправим. Ответственный за доступность: {accessibilityContact}. Эл. почта: {email}, телефон: {phone}."] },
  ],
};

const ALL: Record<Locale, Record<LegalPage, Section[]>> = { he, en, es, ru };

export function getLegal(locale: Locale, page: LegalPage) {
  return ALL[locale][page];
}
export const LEGAL_PAGES: LegalPage[] = ["terms", "privacy", "shipping", "accessibility"];
