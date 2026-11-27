/*
 * Public endpoints of the clara-offers-api Cloudflare Worker. It publishes
 * the active offer and the website content, stores uploaded images, and
 * receives contact-form inquiries. These URLs are public by design.
 * Never put OFFER_ADMIN_TOKEN in this file.
 */
window.CLARA_OFFER_API_URL = 'https://clara-offers-api.rutvik-rushkar.workers.dev/api/offer';
window.CLARA_INQUIRY_API_URL = 'https://clara-offers-api.rutvik-rushkar.workers.dev/api/inquiries';
window.CLARA_CONTENT_API_URL = 'https://clara-offers-api.rutvik-rushkar.workers.dev/api/content';
window.CLARA_IMAGES_API_URL = 'https://clara-offers-api.rutvik-rushkar.workers.dev/api/images';
