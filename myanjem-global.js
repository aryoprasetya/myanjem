/* MyAnjem — cross-page consistency and motion system */
:root{--ma-layout-width:1160px}
.app-header{font-family:Nunito,Arial,sans-serif!important}
.app-header .brand,.app-header .brand small,.app-header .header-link{font-family:Nunito,Arial,sans-serif!important}
.footer{width:min(var(--ma-layout-width),calc(100% - 36px));margin:0 auto!important;padding:22px 0 calc(24px + env(safe-area-inset-bottom))!important;text-align:center!important;color:var(--ma-muted,#817984)!important;font:700 12px/1.6 Nunito,Arial,sans-serif!important;border-top:1px solid var(--ma-border,#eee8ed)!important}
.footer .container{width:100%!important;max-width:none!important}

/* Shared dynamic promotional banner — artwork canvas 2560 × 1440 (16:9). */
#myanjem-banner-slot.myanjem-banner-wrap{display:block;width:min(var(--ma-layout-width),calc(100% - 36px));margin:14px auto 8px;animation:maBannerIn .45s ease both}
.myanjem-banner-wrap{display:block;width:min(var(--ma-layout-width),calc(100% - 36px));margin:14px auto 8px;animation:maBannerIn .45s ease both}
.myanjem-banner-list{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.myanjem-banner-card{position:relative;display:block;overflow:hidden;border:1px solid var(--ma-border,#eee8ed);border-radius:16px;background:var(--ma-surface,#fff);box-shadow:0 5px 20px rgba(30,20,30,.055);text-decoration:none;color:inherit;line-height:1.45;transition:transform .2s ease,box-shadow .2s ease}
.myanjem-banner-card:hover{transform:translateY(-2px);box-shadow:0 10px 28px rgba(30,20,30,.1)}
.myanjem-banner-image{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:#f5f1f4}
.myanjem-banner-caption{display:block;padding:9px 13px;color:var(--ma-text,#28232a);font-weight:800;font-size:12px}
.myanjem-banner-empty{width:100%;min-height:138px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:22px;border:1px dashed #e8c7d8;border-radius:16px;background:linear-gradient(135deg,#fff7fb,#fff 58%,#fff5fa);text-align:center;color:#8c6478}
.myanjem-banner-empty-icon{font-size:22px;line-height:1;color:#e83e8c}
.myanjem-banner-empty-title{font-size:13px;font-weight:900;color:#a03a70}
.myanjem-banner-empty-text{font-size:11px;font-weight:600;color:#947f8c}
.myanjem-banner-image-error{display:grid;place-items:center;min-height:160px;padding:24px;text-align:center;background:#fff7fb;color:#9a426f;font-size:12px;font-weight:700}
.myanjem-banner-card.is-static{cursor:default}
.myanjem-banner-card.image-error{border-style:dashed}
.driver-avatar-photo{width:48px;height:48px;object-fit:cover;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 7px #0002;margin-top:7px}
.driver-profile-inline{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:4px}
.profile-photo-preview{margin-top:8px}
.profile-photo-preview img{width:112px;height:112px;border-radius:16px;object-fit:cover;border:1px solid var(--ma-border,#eee8ed)}
.chat-modal{width:min(560px,calc(100% - 24px))!important}
.chat-messages{height:min(52vh,430px);overflow:auto;padding:12px;background:var(--ma-bg,#f7f5f7);border:1px solid var(--ma-border,#eee8ed);border-radius:12px;margin:12px 0;display:flex;flex-direction:column;gap:8px}
.chat-bubble{max-width:85%;align-self:flex-start;padding:10px 12px;border-radius:14px 14px 14px 4px;background:#fff;border:1px solid var(--ma-border,#eee8ed);color:#29232b;overflow-wrap:anywhere}
.chat-bubble.mine{align-self:flex-end;background:var(--ma-accent-soft,#fff0f6);border-color:var(--ma-accent-soft,#fff0f6);border-radius:14px 14px 4px 14px}
.chat-bubble p{margin:4px 0 6px;white-space:pre-wrap}.chat-bubble small{font-size:10px;color:#8b818b}
.chat-send-form{display:flex;gap:8px}.chat-send-form input{flex:1;min-width:0;border:1px solid var(--ma-border,#eee8ed);border-radius:10px;padding:11px;background:var(--ma-surface,#fff);color:var(--ma-text,#28232a)}
.visually-hidden{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}
.required-mark{color:#c92d75}
@keyframes maBannerIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
@media(max-width:640px){.myanjem-banner-wrap{width:calc(100% - 24px);margin:10px auto 6px}.myanjem-banner-card{border-radius:12px}.myanjem-banner-caption{padding:8px 10px;font-size:11px}.myanjem-banner-empty{min-height:112px;padding:16px}.footer{width:calc(100% - 24px);font-size:11px!important}.chat-send-form .btn{white-space:nowrap}}
@media(prefers-reduced-motion:reduce){.myanjem-banner-wrap,.myanjem-banner-card{animation:none!important;transition:none!important}}

/* Consistent micro-motion across every operational page */
body{animation:maPageEnter .28s ease-out both}
.page,.view,main{animation:maContentEnter .36s ease-out both}
body.ma-page-leaving{opacity:0;transform:translateY(5px);transition:opacity .14s ease,transform .14s ease;pointer-events:none}
@keyframes maPageEnter{from{opacity:.88}to{opacity:1}}
@keyframes maContentEnter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){body,.page,.view,main{animation:none!important}body.ma-page-leaving{opacity:1!important;transform:none!important;transition:none!important}}

.driver-avatar{width:48px;height:48px;flex:none;display:inline-grid;place-items:center;object-fit:cover;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 7px rgba(0,0,0,.12);background:var(--ma-accent-soft,#fff0f6);color:var(--ma-accent,#c92d75);font-size:20px;font-weight:900}
.driver-avatar.placeholder{display:inline-grid}
.driver-chat-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.driver-chat-head small{font-size:11px;color:var(--ma-muted,#817984)}
.driver-chat-form{display:flex;gap:8px;margin-top:10px}
.driver-chat-form input{flex:1;min-width:0;padding:11px;border:1px solid var(--ma-border,#eee8ed);border-radius:10px;background:var(--ma-surface,#fff);color:var(--ma-text,#29232b);font:inherit}
.driver-chat-form .btn{flex:none}
@media(max-width:520px){.driver-chat-form{align-items:stretch}.driver-chat-form .btn{padding-inline:12px}}
/* Shared header geometry, logo treatment, typography and responsive navigation */
.app-header{height:72px!important;display:block!important;background:#fff!important;border-bottom:1px solid var(--ma-border,#eee8ed)!important;position:sticky!important;top:0!important;z-index:1000!important}
.app-header .header-inner{height:100%!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:15px!important}
.app-header .brand{display:flex!important;align-items:center!important;gap:10px!important;color:var(--ma-text,#29232b)!important;font-family:Nunito,Arial,sans-serif!important;font-size:21px!important;font-weight:900!important;letter-spacing:-.4px!important;text-decoration:none!important;line-height:1.1!important}
.app-header .brand-mark{width:40px!important;height:40px!important;flex:none!important;display:grid!important;place-items:center!important;background:transparent!important;border-radius:0!important;box-shadow:none!important;overflow:hidden!important}
.app-header .brand-mark img{display:block!important;width:100%!important;height:100%!important;object-fit:contain!important;background:transparent!important}
.app-header .brand small{display:block!important;margin:2px 0 0!important;color:#817984!important;font-size:10px!important;font-weight:600!important;letter-spacing:.2px!important;line-height:1.2!important}
.app-header .header-actions{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:5px!important}
.app-header .header-link{display:inline-flex!important;align-items:center!important;gap:5px!important;padding:8px 9px!important;border:0!important;border-radius:9px!important;background:transparent!important;color:#5d5660!important;font-family:Nunito,Arial,sans-serif!important;font-size:12px!important;font-weight:800!important;line-height:1.2!important;text-decoration:none!important;white-space:nowrap!important;transition:background .16s ease,color .16s ease!important}
.app-header .header-link:hover{background:#fff0f6!important;color:#c92d75!important}
.app-header .header-datetime{display:flex!important;flex-direction:column!important;align-items:flex-end!important;gap:1px!important;padding-left:7px!important;color:#817984!important;font-family:Nunito,Arial,sans-serif!important;font-size:10px!important;line-height:1.25!important;white-space:nowrap!important}
.app-header .header-clock{font-size:12px!important;font-weight:900!important;color:#c92d75!important;font-variant-numeric:tabular-nums!important}
.app-header .header-date{font-size:10px!important;font-weight:700!important}
@media(max-width:800px){.app-header .header-actions{gap:2px!important}.app-header .header-link{padding:7px 7px!important;font-size:11px!important}}
@media(max-width:640px){.app-header{height:62px!important}.app-header .brand{font-size:18px!important}.app-header .brand-mark{width:35px!important;height:35px!important}.app-header .header-actions .header-link:nth-child(4),.app-header .header-actions .header-link:nth-child(5),.app-header .header-datetime{display:none!important}.app-header .header-link{padding:7px 8px!important;font-size:11px!important}}

/* Admin banner preview mirrors the 16:9 ad canvas. */
.myanjem-admin-banner-preview,.myanjem-admin-banner-thumb{width:100%;aspect-ratio:16/9;overflow:hidden;border:1px solid var(--ma-border,#eee8ed);border-radius:14px;background:#f8f2f6;display:grid;place-items:center;color:var(--ma-muted,#817984);font-size:12px;text-align:center}
.myanjem-admin-banner-preview img,.myanjem-admin-banner-thumb img{display:block;width:100%;height:100%;object-fit:cover}
.myanjem-admin-banner-preview{margin-top:14px;padding:0}
.myanjem-admin-banner-thumb{margin:12px 0}
