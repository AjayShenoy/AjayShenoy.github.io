/*
  Beyond Vectors tracking: one file, loaded on every marketing and checkout page.

  1. Loads the LinkedIn Insight Tag (partner 10281626), so LinkedIn sees every visitor.
  2. Remembers where each visitor came from (UTM tags on the ad / Dub links, LinkedIn's click id, referrer),
     so a purchase can be traced back to the exact ad. Stored in this browser only (localStorage, 90 days).
  3. BV.track('coupon_lead' | 'checkout_started' | 'purchase') sends a LinkedIn conversion.

  The conversions were created in LinkedIn Campaign Manager (ad account 516703504) on 10 Dec 2026.
*/
(function () {
  // ---- 1. LinkedIn Insight Tag ----
  window._linkedin_partner_id = '10281626';
  window._linkedin_data_partner_ids = window._linkedin_data_partner_ids || [];
  window._linkedin_data_partner_ids.push(window._linkedin_partner_id);
  (function (l) {
    if (!l) { window.lintrk = function (a, b) { window.lintrk.q.push([a, b]); }; window.lintrk.q = []; }
    var s = document.getElementsByTagName('script')[0];
    var b = document.createElement('script');
    b.type = 'text/javascript'; b.async = true;
    b.src = 'https://snap.licdn.com/li.lms-analytics/insight.min.js';
    s.parentNode.insertBefore(b, s);
  })(window.lintrk);

  // LinkedIn conversion ids (Campaign Manager → Measure → Conversion tracking)
  var CONVERSIONS = {
    coupon_lead: 31066220,      // "BV - Coupon lead (discount form)": email + phone submitted for the discount code
    checkout_started: 31066228, // "BV - Checkout started (Buy Now)": Buy Now clicked and the Razorpay window opened
    purchase: 31066236          // "BV - Purchase (payment done)": thank-you page after a successful payment
  };

  // ---- 2. Where did this visitor come from? ----
  var KEEP_MS = 90 * 24 * 60 * 60 * 1000;
  var read = function (k) {
    try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v && Date.now() - v.at < KEEP_MS ? v : null; } catch (e) { return null; }
  };
  var write = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  var params = new URLSearchParams(location.search);
  var clean = function (s) { return String(s || '').replace(/[^\w\-.:\/]/g, '').slice(0, 60); };
  var visit = {
    source: clean(params.get('utm_source')),
    medium: clean(params.get('utm_medium')),
    campaign: clean(params.get('utm_campaign')),
    content: clean(params.get('utm_content')),   // which ad, e.g. f1-10-years
    li: clean(params.get('li_fat_id')),          // LinkedIn click id, when LinkedIn adds one
    ref: clean((document.referrer.match(/^https?:\/\/([^\/]+)/) || [])[1]),
    page: clean(location.pathname),
    at: Date.now()
  };
  // Moving between our own pages (or back from the payment window) is not a new arrival
  var ownSite = visit.ref === location.host || /(^|\.)beyondvectors\.com$|(^|\.)razorpay\.com$/.test(visit.ref);
  var cameFromOutside = visit.source || visit.li || (visit.ref && !ownSite);
  if (cameFromOutside) {
    if (!read('bv_src_first')) write('bv_src_first', visit); // first time we ever saw them
    write('bv_src_last', visit);                             // the most recent ad / link they came through
  }

  // A short label like "linkedin/paid/dec12/f1-10-years" (or "ref:google.com", or "direct")
  var label = function (v) {
    if (!v) return 'direct';
    if (v.source) return [v.source, v.medium, v.campaign, v.content].filter(Boolean).join('/');
    if (v.li) return 'linkedin-click';
    return v.ref ? 'ref:' + v.ref : 'direct';
  };

  // ---- 3. Public helpers for the pages ----
  window.BV = {
    // Attribution to attach to a payment, e.g. as Razorpay notes
    source: function () {
      var first = read('bv_src_first'), last = read('bv_src_last');
      return {
        src_last: label(last),
        src_first: label(first),
        src_first_seen: first ? new Date(first.at).toISOString().slice(0, 16) : '',
        li_click: (last && last.li) || ''
      };
    },
    // Send a LinkedIn conversion. once: a key so the same conversion is never sent twice (e.g. a payment id)
    track: function (name, once) {
      var id = CONVERSIONS[name];
      if (!id) return;
      if (once) {
        var key = 'bv_sent_' + name + '_' + once;
        try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch (e) {}
      }
      try { window.lintrk('track', { conversion_id: id }); } catch (e) {}
    }
  };
})();
