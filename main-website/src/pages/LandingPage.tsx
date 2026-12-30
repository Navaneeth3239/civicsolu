import { memo, useEffect, useRef, type SyntheticEvent } from "react";
import { Link } from "react-router-dom";
import { CivicSoluLogo } from "@shared/components/CivicSoluLogo";
import { StatusChip } from "@shared/components/StatusChip";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { SplitText } from "gsap/SplitText";
import { Flip } from "gsap/Flip";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import Lenis from "lenis";

/* CivicSolu — main-website/src/pages/LandingPage.tsx.
 * Existing GSAP and Router packages are reused. Install only lenis.
 * Styles are isolated to this route; the admin console keeps its own theme. */
const APK_DOWNLOAD_PATH = "/downloads/civicsolu-app.apk";
const MANAGER_LOGIN_PATH = "/manager/login";
const MANAGER_SIGNUP_PATH = "/manager/signup";
const SUPER_ADMIN_LOGIN_PATH = "/super-admin/login";
const styles = `/* 01 — Light editorial design system */.civicsolu-page{color-scheme:light;--bg:#F8F8F1;--paper:#FFFEF9;--ink:#18251F;--body:#536259;--green:#087F5B;--forest:#07573F;--mint:#BEE8CF;--amber:#FFB454;--coral:#FF826E;--line:rgba(26,55,39,.13);--glass:rgba(255,255,255,.65);--warm:linear-gradient(110deg,#FFD394,#FFAB8F);--display:"Instrument Serif",Georgia,serif;--sans:"Manrope",Arial,sans-serif;--mono:"Geist Mono",monospace;--gutter:clamp(20px,4vw,64px);--radius:26px}
.civicsolu-page *{box-sizing:border-box}
html:has(.civicsolu-page){scroll-behavior:auto}
.civicsolu-page{margin:0;background:var(--bg);color:var(--ink);font:15px/1.75 var(--sans);-webkit-font-smoothing:antialiased;overflow-x:clip;isolation:isolate}
.civicsolu-page h1, .civicsolu-page h2, .civicsolu-page h3, .civicsolu-page p{margin:0}
.civicsolu-page h1, .civicsolu-page h2, .civicsolu-page h3{font-family:var(--display);font-weight:400;letter-spacing:-.035em;line-height:.99}
.civicsolu-page p{color:var(--body)}
.civicsolu-page a{color:inherit;text-decoration:none}
.civicsolu-page button{font:inherit;color:inherit;cursor:pointer}
.civicsolu-page img, .civicsolu-page svg{display:block;max-width:100%}
.civicsolu-page [hidden]{display:none!important}
.civicsolu-page :focus-visible{outline:3px solid var(--green);outline-offset:5px}
.civicsolu-page ::selection{background:var(--mint);color:var(--forest)}
.civicsolu-page section[id], .civicsolu-page main[id]{scroll-margin-top:110px}
.civicsolu-page .container{width:min(1280px,calc(100% - 2 * var(--gutter)));margin-inline:auto}
.civicsolu-page .grid-12{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:26px}
.civicsolu-page .mono{font:500 10px/1.6 var(--mono);letter-spacing:.09em;text-transform:uppercase}
.civicsolu-page .icon{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round;flex:none}
.civicsolu-page .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.civicsolu-page .skip{position:fixed;top:15px;left:15px;z-index:2000;background:white;padding:12px 20px;border-radius:10px;transform:translateY(-180%)}
.civicsolu-page .skip:focus{transform:none}
.civicsolu-page .green{color:var(--green)}
.civicsolu-page .accent{color:#A24927;background:linear-gradient(115deg,#A25B19,#B44F38);background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent}
.civicsolu-page .section{position:relative;padding-block:clamp(76px,10vw,148px)}
.civicsolu-page .section-heading{max-width:880px;margin-bottom:45px}
.civicsolu-page .section-heading h2{font-size:clamp(3.15rem,6.5vw,6.3rem)}
.civicsolu-page .eyebrow{display:inline-flex;align-items:center;gap:10px;color:var(--forest);margin-bottom:20px}
.civicsolu-page .eyebrow:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--green);box-shadow:0 0 0 4px #087f5b15}
.civicsolu-page .glass{position:relative;isolation:isolate;border:1px solid var(--line);border-radius:var(--radius);background:var(--glass);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:inset 0 1px 0 #fff,0 16px 55px #27442a09}
.civicsolu-page .btn{display:inline-flex;align-items:center;justify-content:center;gap:11px;min-height:52px;padding:13px 22px;border:1px solid transparent;border-radius:999px;font-size:13px;font-weight:800;line-height:1.4;white-space:nowrap;transition:box-shadow .25s,background-color .25s}
.civicsolu-page .btn .icon{width:17px;height:17px}
.civicsolu-page .btn.primary{background:var(--warm);color:#402513;box-shadow:0 9px 24px #dc8c5630,inset 0 1px 0 #ffffff9c}
.civicsolu-page .btn.primary:hover{box-shadow:0 12px 30px #dc8c5655}
.civicsolu-page .btn.secondary{background:#e6f4e9;color:var(--forest);border-color:#087f5b2b}
.civicsolu-page .btn.secondary:hover{background:#d6eddf}
.civicsolu-page .text-link{display:inline-flex;align-items:center;gap:9px;color:var(--forest);font-size:13px;font-weight:800;padding:9px 0}
.civicsolu-page .text-link:hover{text-decoration:underline;text-underline-offset:4px}
/* 02 — Ambient light and film texture */.civicsolu-page .ambient{position:fixed;inset:-30px;z-index:-2;pointer-events:none;overflow:hidden}
.civicsolu-page .aurora{position:absolute;width:min(70vw,900px);aspect-ratio:1;border-radius:50%;filter:blur(55px);opacity:.33;background:radial-gradient(circle,var(--color),transparent 68%)}
.civicsolu-page .aurora:nth-child(1){--color:#FBC587;top:-40%;left:-20%}
.civicsolu-page .aurora:nth-child(2){--color:#91DAB4;top:-10%;right:-23%}
.civicsolu-page .aurora:nth-child(3){--color:#FFB5A4;bottom:-45%;right:-12%}
.civicsolu-page .aurora:nth-child(4){--color:#91DAB4;bottom:-30%;left:-25%;opacity:.22}
.civicsolu-page .grain{position:fixed;inset:0;pointer-events:none;z-index:80;opacity:.045;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.86' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='%23000' filter='url(%23n)' d='M0 0h180v180H0z'/%3E%3C/svg%3E")}
.civicsolu-page .progress{position:fixed;inset:0 0 auto;height:3px;z-index:300;pointer-events:none;background:linear-gradient(90deg,var(--amber),var(--coral),var(--green));transform:scaleX(0);transform-origin:left}
.civicsolu-page .cursor-dot, .civicsolu-page .cursor-ring{position:fixed;left:0;top:0;z-index:400;pointer-events:none;border-radius:50%;opacity:0}
.civicsolu-page .cursor-dot{width:7px;height:7px;background:var(--green)}
.civicsolu-page .cursor-ring{width:34px;height:34px;border:1px solid #087f5b99}
/* 03 — Preloader */.civicsolu-page .preloader{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;pointer-events:none}
.civicsolu-page .curtain{position:absolute;inset:0 auto 0 0;width:50.1%;background:var(--paper)}
.civicsolu-page .curtain.right{left:auto;right:0}
.civicsolu-page .loader-inner{position:relative;width:min(470px,80vw)}
.civicsolu-page .loader-inner svg{width:100%;overflow:visible}
.civicsolu-page .loader-inner text{font:110px var(--display);letter-spacing:-5px}
.civicsolu-page .loader-stroke{fill:none;stroke:var(--green);stroke-width:1;stroke-dasharray:1700;stroke-dashoffset:1700}
.civicsolu-page .loader-fill-text{fill:var(--ink);opacity:0}
.civicsolu-page .loader-meta{display:flex;justify-content:space-between;color:var(--forest)}
.civicsolu-page .loader-track{height:2px;background:var(--line);margin-top:12px}
.civicsolu-page .loader-bar{height:100%;background:var(--green);transform:scaleX(0);transform-origin:left}
/* 04 — Floating navigation */.civicsolu-page .site-header{position:sticky;top:0;z-index:100;padding:16px 0;pointer-events:none}
.civicsolu-page .nav-shell{position:relative;z-index:2;width:min(1220px,calc(100% - 32px));margin:auto;display:flex;align-items:center;justify-content:space-between;gap:18px;min-height:70px;padding:10px 14px 10px 22px;border-radius:100px;border:1px solid var(--line);background:rgba(255,254,249,.89);pointer-events:auto;transition:background .25s,box-shadow .25s}
.civicsolu-page .nav-shell.scrolled{background:rgba(255,254,249,.9);backdrop-filter:blur(22px);box-shadow:0 10px 35px #18352410}
.civicsolu-page .brand{display:inline-flex;align-items:center;gap:8px;white-space:nowrap;font:32px/1 var(--display);letter-spacing:-.045em}
.civicsolu-page .brand-dot{color:var(--green);margin-left:-7px}
.civicsolu-page .mark{position:relative;display:grid;place-items:center;width:34px;height:34px;border-radius:12px;background:var(--green);color:white;overflow:hidden}
.civicsolu-page .mark .icon{width:22px;height:22px}
.civicsolu-page .mark img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:var(--paper)}
.civicsolu-page .nav-links, .civicsolu-page .nav-actions{display:flex;align-items:center;gap:clamp(12px,1.6vw,24px)}
.civicsolu-page .nav-links a{position:relative;font-size:12px;font-weight:800;color:var(--body);padding:8px 0}
.civicsolu-page .nav-links a:hover, .civicsolu-page .nav-links a[aria-current]{color:var(--green)}
.civicsolu-page .nav-indicator{position:absolute;inset:auto 0 1px;height:2px;background:var(--green)}
.civicsolu-page .nav-actions{gap:9px}
.civicsolu-page .nav-actions .btn{min-height:40px;padding:10px 14px;font-size:11px}
.civicsolu-page .menu-toggle{display:none;place-items:center;width:44px;height:44px;border-radius:50%;border:1px solid var(--line);background:#e7f3e9}
.civicsolu-page .menu-toggle span{width:19px;height:1px;background:var(--forest);display:block}
.civicsolu-page .menu-toggle span+span{margin-top:5px}
.civicsolu-page .mobile-menu{display:none}
.civicsolu-page.menu-open .menu-toggle span:first-child{transform:translateY(3px) rotate(45deg)}
.civicsolu-page.menu-open .menu-toggle span:last-child{transform:translateY(-3px) rotate(-45deg)}
/* 05 — Hero / lifecycle */.civicsolu-page .hero{position:relative;min-height:calc(100svh - 102px);display:flex;align-items:center;padding-block:clamp(55px,7vw,110px) 78px;isolation:isolate;overflow:clip}
.civicsolu-page .hero-bg{position:absolute;inset:0;z-index:-1;overflow:hidden;background:radial-gradient(ellipse at 87% 45%,#c5e7ce95,transparent 57%)}
.civicsolu-page .hero-bg img{position:absolute;inset:-10% 0 auto auto;width:78%;height:120%;object-fit:cover;opacity:.2;filter:grayscale(.8) saturate(.65)}
.civicsolu-page .hero-bg:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,var(--bg) 0%,#f8f8f1ec 30%,#f8f8f13b 80%),linear-gradient(0deg,var(--bg),transparent 35%)}
.civicsolu-page .hero-layout{align-items:center;gap:42px 30px}
.civicsolu-page .hero-copy{grid-column:span 7}
.civicsolu-page .hero-visual{grid-column:span 5;min-width:0;perspective:1200px}
.civicsolu-page .hero-badge{display:inline-flex;align-items:center;gap:9px;padding:9px 14px;border:1px solid #087f5b24;background:#e8f4e9;border-radius:999px;color:var(--forest);margin-bottom:25px}
.civicsolu-page .hero-badge:before{content:"";width:6px;height:6px;background:var(--green);border-radius:50%}
.civicsolu-page .hero h1{font-size:clamp(3.7rem,7.6vw,9rem);line-height:.87;letter-spacing:-.04em}
.civicsolu-page .hero-title-line{display:block}
.civicsolu-page .hero-title-line+.hero-title-line{margin-top:9px}
.civicsolu-page .hero-description{max-width:620px;margin-top:28px;font-size:clamp(14px,1.5vw,17px);line-height:1.9}
.civicsolu-page .hero-actions, .civicsolu-page .cta-actions{display:flex;flex-wrap:wrap;align-items:center;gap:13px;margin-top:28px}
.civicsolu-page .hero-meta{display:flex;flex-wrap:wrap;gap:8px 13px;margin-top:27px;color:var(--body);font-size:9px}
.civicsolu-page .hero-meta span+span:before{content:"·";color:var(--green);margin-right:13px}
.civicsolu-page .motion-toggle{padding:6px 0;margin-top:12px;border:0;background:none;color:var(--forest);font-size:11px;text-decoration:underline;text-underline-offset:4px}
.civicsolu-page .ticket-float{position:relative}
.civicsolu-page .ticket-panel{padding:clamp(18px,2.8vw,32px);border-radius:30px;background:rgba(255,255,251,.83);transform-style:preserve-3d;box-shadow:0 24px 85px #24543a1b,inset 0 1px 0 white}
.civicsolu-page .ticket-top, .civicsolu-page .ticket-summary, .civicsolu-page .ticket-footer{display:flex;align-items:center;justify-content:space-between;gap:10px}
.civicsolu-page .ticket-top{padding-bottom:19px;border-bottom:1px solid var(--line)}
.civicsolu-page .ticket-top h2{font-size:clamp(27px,3vw,39px)}
.civicsolu-page .demo, .civicsolu-page .current-status{white-space:nowrap;border:1px solid #087f5b25;background:#e7f4e9;color:var(--forest);border-radius:999px;padding:6px 10px;font-size:10px}
.civicsolu-page .ticket-summary{margin-block:21px 15px}
.civicsolu-page .ticket-summary p{font-size:11px}
.civicsolu-page .current-status{font-weight:800}
.civicsolu-page .lifecycle{position:relative}
.civicsolu-page .life-path{position:absolute;inset:0 auto 0 0;width:28px;height:100%;overflow:visible;pointer-events:none}
.civicsolu-page .life-line{fill:none;stroke:#087f5b35;stroke-width:1;vector-effect:non-scaling-stroke}
.civicsolu-page .travel-dot{fill:var(--green);opacity:0;filter:drop-shadow(0 0 3px #087f5b80)}
.civicsolu-page .life-list{list-style:none;padding:0;margin:0}
.civicsolu-page .life-row{display:grid;grid-template-columns:15px minmax(0,1fr) auto;align-items:center;gap:12px;min-height:76px;padding:11px 9px 11px 6px;border-radius:14px;transition:background .25s}
.civicsolu-page .life-row.active{background:#d8eee287}
.civicsolu-page .status-dot{width:15px;height:15px;border-radius:50%;border:1px solid #72917e;background:var(--paper);z-index:1}
.civicsolu-page .life-row.active .status-dot{background:var(--green);border-color:var(--green);box-shadow:0 0 0 4px #087f5b1a,0 0 13px #087f5b55}
.civicsolu-page .life-row strong{font-size:13px;font-weight:800}
.civicsolu-page .life-row p{font-size:11px;line-height:1.5}
.civicsolu-page .life-index{color:var(--body);font-size:9px}
.civicsolu-page .ticket-footer{margin-top:16px;padding-top:15px;border-top:1px solid var(--line);flex-wrap:wrap;color:var(--forest);font-size:9px}
.civicsolu-page .visual-caption{text-align:center;color:var(--forest);margin-top:21px}
.civicsolu-page .visual-orbit{position:absolute;inset:-9%;border:1px solid #087f5b15;border-radius:50%;transform:rotate(-25deg);z-index:-1;pointer-events:none}
/* 06 — Horizontal problem story */.civicsolu-page .problem-track{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.civicsolu-page .problem-shell{min-width:0}
.civicsolu-page .problem-card{display:flex;flex-direction:column;height:100%;min-height:330px;padding:clamp(23px,3vw,40px)}
.civicsolu-page .card-top{display:flex;align-items:center;justify-content:space-between;gap:15px;color:var(--forest)}
.civicsolu-page .card-top .icon{width:38px;height:38px;color:var(--green)}
.civicsolu-page .problem-card h3, .civicsolu-page .feature-card h3{font-size:clamp(2rem,3.5vw,3.3rem);margin-top:25px}
.civicsolu-page .problem-card p, .civicsolu-page .feature-card p{font-size:14px;margin-top:14px}
.civicsolu-page .solution{margin-top:auto;padding-top:20px;border-top:1px solid var(--line)}
.civicsolu-page .problem-card>p{margin-bottom:24px}
.civicsolu-page .solution .mono{color:var(--green);font-weight:600}
.civicsolu-page .solution p{font-size:13px;margin-top:8px}
.civicsolu-page .story-counter{display:flex;align-items:center;gap:18px;margin-top:22px;color:var(--forest)}
.civicsolu-page .story-rail{height:2px;background:var(--line);flex:1}
.civicsolu-page .story-fill{height:100%;background:var(--green);transform-origin:left}
.civicsolu-page.horizontal-ready .problem-viewport{width:100%;overflow:hidden}
.civicsolu-page.horizontal-ready .problem-track{display:flex;width:max-content;padding-inline:calc((var(--story-width) - var(--card-width))/2);gap:24px}
.civicsolu-page.horizontal-ready .problem-shell{width:var(--card-width);flex:none}
.civicsolu-page.horizontal-ready .problem-card{min-height:300px}
.civicsolu-page.horizontal-ready .problem-pin{--story-width:min(1280px,calc(100vw - 2 * var(--gutter)));--card-width:min(76vw,820px)}
/* 07 — Vertical workflow */.civicsolu-page .workflow-timeline{position:relative;max-width:1000px;margin:auto}
.civicsolu-page .workflow-line{position:absolute;top:10px;bottom:10px;left:50%;width:2px;background:var(--line);transform:translateX(-50%)}
.civicsolu-page .workflow-fill{position:absolute;inset:0;background:linear-gradient(var(--green),#87cda6);transform-origin:top;box-shadow:0 0 12px #087f5b40}
.civicsolu-page .workflow-row{position:relative;display:grid;grid-template-columns:1fr 60px 1fr;align-items:center;min-height:140px;padding:8px 0}
.civicsolu-page .step-card{display:flex;align-items:flex-start;gap:20px;padding:22px;border-radius:22px}
.civicsolu-page .workflow-row:nth-of-type(even) .step-card{grid-column:1;grid-row:1}
.civicsolu-page .workflow-row:nth-of-type(odd) .step-card{grid-column:3;grid-row:1}
.civicsolu-page .step-node{position:absolute;top:50%;left:50%;width:12px;height:12px;border-radius:50%;background:var(--paper);border:1px solid var(--green);transform:translate(-50%,-50%)}
.civicsolu-page .workflow-row.active .step-node{background:var(--green);box-shadow:0 0 0 6px #087f5b17}
.civicsolu-page .workflow-row.active .step-card{border-color:#087f5b5c;background:#f0faf0}
.civicsolu-page .step-number{font:54px/.95 var(--display);color:var(--green);font-variant-numeric:tabular-nums}
.civicsolu-page .step-card h3{font-size:34px;margin-bottom:6px}
.civicsolu-page .step-card strong{font-size:12px}
.civicsolu-page .step-card p{font-size:12px;margin-top:8px}
.civicsolu-page .step-label{padding:0 18px;color:var(--forest)}
.civicsolu-page .workflow-row:nth-of-type(even) .step-label{grid-column:3;grid-row:1}
.civicsolu-page .workflow-row:nth-of-type(odd) .step-label{grid-column:1;grid-row:1;text-align:right}
/* 08 — Glass bento */.civicsolu-page .bento{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:20px}
.civicsolu-page .feature-card{min-height:320px;padding:clamp(25px,3.8vw,43px);overflow:hidden;transform-style:preserve-3d}
.civicsolu-page .feature-card:nth-child(1), .civicsolu-page .feature-card:nth-child(4){grid-column:span 7}
.civicsolu-page .feature-card:nth-child(2), .civicsolu-page .feature-card:nth-child(3){grid-column:span 5}
.civicsolu-page .feature-card h3, .civicsolu-page .feature-card p, .civicsolu-page .tags, .civicsolu-page .card-top{position:relative;z-index:1}
.civicsolu-page .feature-card .feature-icon{width:56px;height:56px;padding:12px;border-radius:18px;background:#e5f3e8;border:1px solid #087f5b1a}
.civicsolu-page .feature-card p{max-width:490px}
.civicsolu-page .tags{display:flex;flex-wrap:wrap;gap:7px;margin-top:23px}
.civicsolu-page .tags span{font-size:10px;color:var(--forest);background:#e8f4e99e;border:1px solid #087f5b1a;border-radius:100px;padding:5px 10px}
.civicsolu-page .spotlight{position:absolute;left:0;top:0;width:340px;height:340px;pointer-events:none;opacity:0;background:radial-gradient(circle,#8fdfb45e,transparent 68%);z-index:-1}
.civicsolu-page .feature-orbit, .civicsolu-page .metric-ring{position:absolute;right:-80px;bottom:-120px;width:330px;height:330px;border-radius:50%;border:1px solid #087f5b24;background:radial-gradient(circle,#a9e3b72e,transparent 65%);pointer-events:none}
.civicsolu-page .feature-orbit:before, .civicsolu-page .feature-orbit:after, .civicsolu-page .metric-ring:before, .civicsolu-page .metric-ring:after{content:"";position:absolute;border:1px solid #087f5b22;border-radius:inherit;inset:30px}
.civicsolu-page .feature-orbit:after, .civicsolu-page .metric-ring:after{inset:60px}
/* 09 — Trades */.civicsolu-page .marquees{display:grid;gap:11px;overflow:hidden;margin-bottom:45px;mask-image:linear-gradient(90deg,transparent,#000 7%,#000 93%,transparent)}
.civicsolu-page .marquee-row{overflow:hidden}
.civicsolu-page .marquee-track{display:flex;width:max-content}
.civicsolu-page .marquee-group{display:flex;gap:12px;padding-right:12px;flex:none}
.civicsolu-page .marquee-group span{display:inline-flex;align-items:center;gap:10px;white-space:nowrap;padding:12px 22px;border-radius:100px;border:1px solid #087f5b20;background:#e7f3e8;color:var(--forest);font-size:13px;font-weight:700}
.civicsolu-page .marquee-group span:before{content:"";width:6px;height:6px;background:var(--green);border-radius:50%}
.civicsolu-page .marquee-row:nth-child(2) .marquee-group span{background:#fff3e5;border-color:#b86b2420;color:#80471f}
.civicsolu-page .marquee-row:nth-child(2) .marquee-group span:before{background:#bd7940}
.civicsolu-page .trades-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:13px}
.civicsolu-page .trade-tile{min-width:0;min-height:180px;overflow:hidden;border-radius:22px}
.civicsolu-page .trade-tile summary{position:relative;display:flex;flex-direction:column;gap:13px;justify-content:center;padding:20px;min-height:178px;list-style:none;cursor:pointer}
.civicsolu-page .trade-tile summary::-webkit-details-marker{display:none}
.civicsolu-page .trade-tile summary:focus-visible{outline-offset:-5px}
.civicsolu-page .trade-tile .icon{width:34px;height:34px;color:var(--green)}
.civicsolu-page .trade-index{position:absolute;top:14px;right:16px;color:var(--body)}
.civicsolu-page .trade-name{font-size:13px;font-weight:800;line-height:1.4}
.civicsolu-page .trade-plus{position:absolute;right:16px;bottom:12px;color:var(--green);font-size:19px}
.civicsolu-page .trade-tile[open]{background:#eaf6ec;border-color:#087f5b45}
.civicsolu-page .trade-tile[open] summary{min-height:100px;padding-block:15px 7px;gap:6px}
.civicsolu-page .trade-tile[open] .trade-plus{transform:rotate(45deg)}
.civicsolu-page .trade-description{font-size:12px;padding:0 20px 20px;line-height:1.5}
/* 10 — Proof and CTA */.civicsolu-page .metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.civicsolu-page .metric-card{min-height:260px;padding:30px;overflow:hidden}
.civicsolu-page .metric-number{display:block;position:relative;color:var(--green);font:clamp(6rem,10vw,10rem)/.87 var(--display);letter-spacing:-.06em;font-variant-numeric:tabular-nums}
.civicsolu-page .metric-card h3{position:relative;font:800 18px/1.4 var(--sans);letter-spacing:0;margin-top:23px}
.civicsolu-page .metric-card p{position:relative;font-size:12px;margin-top:5px}
.civicsolu-page .metric-ring{width:240px;height:240px;bottom:-66px;right:-60px}
.civicsolu-page .placeholder{display:flex;align-items:flex-start;justify-content:space-between;gap:15px;margin-top:23px;padding:23px;border:1px dashed #087f5b35;border-radius:22px;background:#ffffff46}
.civicsolu-page .placeholder strong{color:var(--forest)}
.civicsolu-page .placeholder p{font-size:13px;margin-top:8px}
.civicsolu-page .placeholder .icon{color:var(--green)}
.civicsolu-page .deploy{isolation:isolate;text-align:center;overflow:clip}
.civicsolu-page .cta-aurora{position:absolute;z-index:-1;top:50%;left:50%;width:min(1050px,140vw);aspect-ratio:1.7;transform:translate(-50%,-50%);background:radial-gradient(ellipse at 36% 50%,#a1dbb9a0,transparent 60%),radial-gradient(ellipse at 68% 45%,#ffcf9eac,transparent 58%);filter:blur(35px);pointer-events:none}
.civicsolu-page .cta-content{padding-block:45px}
.civicsolu-page .cta-content h2{font-size:clamp(3.8rem,10vw,9rem);line-height:.89}
.civicsolu-page .cta-content p{max-width:570px;margin:23px auto 0}
.civicsolu-page .cta-actions{justify-content:center}
.civicsolu-page .footer{padding:50px 0 24px;background:#e8f0e3b3;border-top:1px solid var(--line);overflow:clip}
.civicsolu-page .footer-top{display:grid;grid-template-columns:1fr 1fr;gap:30px}
.civicsolu-page .footer-top p{margin-top:18px;max-width:420px;font-size:13px}
.civicsolu-page .footer-links{display:flex;flex-wrap:wrap;gap:13px 23px;align-content:flex-start;justify-content:flex-end}
.civicsolu-page .footer-links a{font-size:12px;font-weight:700;color:var(--forest)}
.civicsolu-page .footer-links a:hover{text-decoration:underline}
.civicsolu-page .footer-wordmark{font:clamp(60px,22vw,320px)/.83 var(--display);color:var(--forest);white-space:nowrap;letter-spacing:-.045em;text-align:center;overflow:hidden;margin:65px 0 30px}
.civicsolu-page .footer-bottom{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;padding-top:22px;border-top:1px solid var(--line);color:var(--forest)}
/* 11 — Responsive / accessible fallback */html.lenis, html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis [data-lenis-prevent]{overscroll-behavior:contain}
@media (max-width:1023px){
.civicsolu-page .site-header{position:relative}
.civicsolu-page .nav-links, .civicsolu-page .nav-actions{display:none}
.civicsolu-page .mobile-menu{display:block;pointer-events:auto;padding:20px var(--gutter)}
.civicsolu-page .mobile-links{display:flex;flex-wrap:wrap;gap:12px}
.civicsolu-page .mobile-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}
.civicsolu-page.nav-ready .site-header{position:sticky}
.civicsolu-page.nav-ready .menu-toggle{display:grid;align-content:center}
.civicsolu-page.nav-ready .mobile-menu{position:fixed;inset:0;z-index:1;display:flex;flex-direction:column;justify-content:center;padding:115px var(--gutter) 35px;background:var(--paper);overflow:auto}
.civicsolu-page.nav-ready .mobile-links{flex-direction:column;gap:9px}
.civicsolu-page.nav-ready .mobile-links a{font:clamp(2.7rem,8vw,4.8rem)/1 var(--display);color:var(--forest)}
body:has(.civicsolu-page.menu-open){overflow:hidden}
.civicsolu-page .hero{min-height:auto}
.civicsolu-page .hero-copy, .civicsolu-page .hero-visual{grid-column:1/-1}
.civicsolu-page .hero h1{font-size:clamp(3.5rem,10vw,8rem)}
.civicsolu-page .hero-visual{width:min(100%,610px);margin:auto}
.civicsolu-page .problem-track{grid-template-columns:1fr}
.civicsolu-page .problem-card{min-height:260px}
.civicsolu-page .trades-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.civicsolu-page .aurora{filter:blur(35px)}
}
@media (max-width:700px){
.civicsolu-page .section{padding-block:74px}
.civicsolu-page .section-heading{margin-bottom:29px}
.civicsolu-page .section-heading h2{font-size:clamp(3rem,10vw,5rem)}
.civicsolu-page .hero{padding:37px 0 65px}
.civicsolu-page .hero h1{font-size:clamp(3.45rem,12vw,6rem);line-height:.94}
.civicsolu-page .hero-badge{font-size:9px;margin-bottom:20px}
.civicsolu-page .hero-description{margin-top:21px}
.civicsolu-page .hero-actions{flex-direction:column;align-items:stretch;max-width:440px}
.civicsolu-page .hero-actions .text-link{align-self:flex-start}
.civicsolu-page .hero-meta{flex-direction:column;gap:6px}
.civicsolu-page .hero-meta span+span:before{content:none}
.civicsolu-page .hero-bg img{width:100%}
.civicsolu-page .hero-bg:after{background:linear-gradient(0deg,var(--bg),transparent 35%),linear-gradient(90deg,#f8f8f1d9,#f8f8f16e)}
.civicsolu-page .ticket-panel{border-radius:24px;padding:17px}
.civicsolu-page .ticket-top h2{font-size:28px}
.civicsolu-page .visual-orbit{inset:-5%}
.civicsolu-page .workflow-line, .civicsolu-page .step-node{left:7px}
.civicsolu-page .workflow-row{display:block;padding:8px 0 8px 24px;min-height:0}
.civicsolu-page .step-card{padding:19px;gap:13px}
.civicsolu-page .step-number{font-size:44px}
.civicsolu-page .step-label{display:none}
.civicsolu-page .bento .feature-card{grid-column:1/-1;min-height:285px}
.civicsolu-page .card-top .mono{max-width:155px;text-align:right}
.civicsolu-page .trades-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.civicsolu-page .trade-tile{min-height:168px}
.civicsolu-page .trade-tile summary{min-height:166px;padding:16px}
.civicsolu-page .trade-description{padding:0 16px 16px}
.civicsolu-page .metrics{grid-template-columns:1fr;gap:14px}
.civicsolu-page .metric-card{min-height:220px}
.civicsolu-page .cta-content{padding-block:22px}
.civicsolu-page .cta-actions{flex-direction:column;max-width:430px;margin-inline:auto}
.civicsolu-page .footer-top{grid-template-columns:1fr}
.civicsolu-page .footer-links{justify-content:flex-start}
.civicsolu-page .footer-wordmark{font-size:22vw;margin-top:45px}
}
@media (prefers-reduced-motion:reduce){
.civicsolu-page *, .civicsolu-page *::before, .civicsolu-page *::after{animation-duration:.001ms!important;transition-duration:.001ms!important;scroll-behavior:auto!important}
.civicsolu-page .preloader, .civicsolu-page .cursor-dot, .civicsolu-page .cursor-ring, .civicsolu-page .progress{display:none!important}
.civicsolu-page .marquees{mask-image:none}
.civicsolu-page .marquee-row{overflow-x:auto}
}
.civicsolu-page{position:relative;isolation:isolate;min-height:100vh}

/* Integration overrides: independent of Tailwind's container and admin tokens. */
.civicsolu-page { overflow: visible; }
.civicsolu-page .brand { font-family: var(--sans); }
.civicsolu-page .brand img { flex-shrink: 0; }
.civicsolu-page .life-row > div { min-width: 0; }
.civicsolu-page .hero-title-line { overflow-wrap: normal; }
.civicsolu-page .footer-wordmark { padding-bottom: .12em; }
.civicsolu-page .mobile-menu[hidden] { display: none !important; }
@media(max-width: 380px) { .civicsolu-page .hero h1 { font-size: 3.2rem; } }
`;

function hideMissingImage(event: SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.hidden = true;
}

function mountAnimations(page: HTMLDivElement) {
  const $ = <T extends Element = HTMLElement>(s: string, p: ParentNode = page): T => {
    const element = p.querySelector<T>(s);
    if (!element) throw new Error(`CivicSolu landing element missing: ${s}`);
    return element;
  };
  const $$ = <T extends Element = HTMLElement>(s: string, p: ParentNode = page): T[] => Array.from(p.querySelectorAll<T>(s));
  const native = new AbortController();
  let disposedPage = false;
  const root = page, body = page, menu = $('.mobile-menu'), toggle = $('.menu-toggle'), nav = $('.nav-shell'), loader = $('.preloader'), motion = $('.motion-toggle');
  const mobile = matchMedia('(max-width:1023px)'), reduce = matchMedia('(prefers-reduced-motion:reduce)');
  let lenis: Lenis | null = null, opened = false, menuTween: gsap.core.Animation | undefined, mm: ReturnType<typeof gsap.matchMedia> | undefined, introPlayed = false, paused = false, anchorTween: gsap.core.Tween | undefined;
  $('#year').textContent = String(new Date().getFullYear());
  body.classList.add('nav-ready'); menu.hidden = true;
  /* Accessible overlay navigation, independent of animation libraries */
  function setMenu(open: boolean, animate = true) {
    opened = !!open && mobile.matches; menuTween?.kill();
    body.classList.toggle('menu-open', opened); toggle.setAttribute('aria-expanded', String(opened)); toggle.setAttribute('aria-label', opened ? 'Close menu' : 'Open menu');
    $('#main-content').inert = opened; $('.footer').inert = opened;
    const can = animate && !reduce.matches;
    if (opened) { menu.hidden = false; lenis?.stop(); if (can) { menuTween = gsap.timeline().fromTo(menu, { clipPath: 'inset(0 0 100% 0)', opacity: 0 }, { clipPath: 'inset(0 0 0% 0)', opacity: 1, duration: .45, ease: 'expo.inOut' }).fromTo($$('.mobile-links a,.mobile-actions'), { y: 24, opacity: 0 }, { y: 0, opacity: 1, stagger: .065, duration: .5, ease: 'power3.out' }, '-=.2'); } else { gsap.set([menu, ...$$('.mobile-links a,.mobile-actions')], { clearProps: 'all' }); } toggle.focus({ preventScroll: true }); }
    else { lenis?.start(); if (can && !menu.hidden) { menuTween = gsap.to(menu, { opacity: 0, clipPath: 'inset(0 0 100% 0)', duration: .25, onComplete: () => { if (!opened) menu.hidden = true; gsap.set([menu, ...$$('.mobile-links a,.mobile-actions')], { clearProps: 'all' }); } }); } else { menu.hidden = true; gsap.set([menu, ...$$('.mobile-links a,.mobile-actions')], { clearProps: 'all' }); } }
  }
  toggle.addEventListener('click', () => setMenu(!opened), { signal: native.signal }); mobile.addEventListener('change', () => setMenu(false, false), { signal: native.signal }); reduce.addEventListener('change', () => setMenu(opened, false), { signal: native.signal });
  document.addEventListener('keydown', (e: KeyboardEvent) => { if (!opened) return; if (e.key === 'Escape') { setMenu(false); toggle.focus(); } if (e.key === 'Tab') { const links = [$('.nav-shell .brand'), toggle, ...$$('a', menu)], first = links[0], last = links.at(-1); if (!first || !last) return; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } } }, { signal: native.signal });
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false, false), { signal: native.signal }));
  const navbar = () => nav.classList.toggle('scrolled', scrollY > 24); navbar(); window.addEventListener('scroll', navbar, { passive: true, signal: native.signal });
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, SplitText, Flip, MotionPathPlugin);
  let raf = 0; function refresh() { if (disposedPage) return; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => ScrollTrigger.refresh()); }
  function setup() {
    if (disposedPage) return;
    mm = gsap.matchMedia();
    mm.add({ all: '(min-width:0px)', desktop: '(min-width:1024px) and (hover:hover) and (pointer:fine)', tall: '(min-height:800px)', reduce: '(prefers-reduced-motion:reduce)' }, media => {
      if (media.conditions?.reduce) { loader.hidden = true; return; }
      const { desktop, tall } = media.conditions || {}, clean: Array<() => void> = [], splits: SplitText[] = [], loops: Array<{ animation: gsap.core.Animation; target: Element | null; visible: boolean }> = []; let disposed = false, localLenis: Lenis | null = null; const ctx = gsap.context(() => { }, page);
      const scoped = (fn: () => void) => { if (!disposed) ctx.add(fn); };
      type Events = WindowEventMap & DocumentEventMap;
      const on = <K extends keyof Events>(el: EventTarget, name: K, fn: (event: Events[K]) => void, opt?: AddEventListenerOptions) => {
        const listener = fn as EventListener;
        el.addEventListener(name, listener, opt);
        clean.push(() => el.removeEventListener(name, listener, opt));
      };
      const split = (el: HTMLElement, opts: Parameters<typeof SplitText.create>[1]) => { const s = SplitText.create(el, opts); splits.push(s); return s; };
      const loop = (animation: gsap.core.Animation, target: Element | null = null) => { loops.push({ animation, target, visible: true }); return animation; };
      const sync = () => loops.forEach(x => x.animation.paused(paused || document.hidden || !x.visible));
      function teardown() { if (disposed) return; disposed = true; clean.reverse().forEach(fn => { try { fn(); } catch (e) { console.warn(e); } }); ctx.revert(); splits.forEach(s => { if (s.isSplit) s.revert(); }); body.classList.remove('horizontal-ready', 'workflow-pinned'); root.classList.remove('js'); loader.hidden = true; motion.hidden = true; $('.cursor-dot').hidden = $('.cursor-ring').hidden = true; }
      try {
        ctx.add(() => {
          root.classList.add('js');
          /* Lenis and ScrollToPlugin anchors */
          { localLenis = new Lenis({ smoothWheel: true, syncTouch: false, autoRaf: false, duration: 1.1 }); lenis = localLenis; const instance = localLenis; const update = () => ScrollTrigger.update(), tick = (t: number) => instance.raf(t * 1000); instance.on('scroll', update); gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0); clean.push(() => { gsap.ticker.remove(tick); instance.off('scroll', update); instance.destroy(); gsap.ticker.lagSmoothing(500, 33); if (lenis === localLenis) lenis = null; }); }
          on(document, 'click', e => { const a = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]'); if (!a || !page.contains(a) || a.classList.contains('skip') || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return; const id = a.hash.slice(1), target = document.getElementById(id); if (!target || !page.contains(target)) return; e.preventDefault(); anchorTween?.kill(); if (opened) setMenu(false, false); if (id !== 'top') { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); } localLenis?.stop(); const restore = () => { localLenis?.start(); localLenis?.scrollTo(scrollY, { immediate: true, force: true }); }; scoped(() => { anchorTween = gsap.to(window, { duration: 1.1, scrollTo: { y: id === 'top' ? 0 : target, offsetY: id === 'top' ? 0 : 106, autoKill: true, onAutoKill: restore }, ease: 'power3.inOut', onComplete: restore, onInterrupt: restore }); }); try { history.pushState(history.state, '', a.hash); } catch { /* History unavailable in file previews. */ } }); clean.push(() => anchorTween?.kill());
          /* Master preloader + masked hero */
          if (!introPlayed && scrollY < 20 && !location.hash) {
            introPlayed = true; loader.hidden = false; const failSafe = setTimeout(() => { loader.hidden = true; }, 6000); clean.push(() => clearTimeout(failSafe)); const count = { n: 0 }, hs = $$('.hero-title-line').map(el => split(el, { type: 'lines,words,chars', mask: 'lines' })); const chars = hs.flatMap(s => s.chars);
            gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: () => { clearTimeout(failSafe); loader.hidden = true; hs.forEach(s => s.revert()); gsap.set('.hero-accent', { clearProps: 'filter,opacity' }); } })
              .to('.loader-stroke', { strokeDashoffset: 0, duration: 1, ease: 'power2.inOut' }, 0).to(count, { n: 100, duration: 1, snap: { n: 1 }, onUpdate: () => $('.loader-counter').textContent = String(count.n).padStart(3, '0') }, 0).to('.loader-bar', { scaleX: 1, duration: 1 }, 0).to('.loader-fill-text', { opacity: 1, duration: .3 }, .7).to('.loader-inner', { opacity: 0, scale: .95, duration: .25 }, 1).to('.curtain.left', { xPercent: -101, duration: .9, ease: 'expo.inOut' }, 1.15).to('.curtain.right', { xPercent: 101, duration: .9, ease: 'expo.inOut' }, 1.15).from(chars, { yPercent: 120, rotation: 6, stagger: .015, duration: 1.1 }, 1.4).from('.hero-accent', { opacity: 0, filter: 'blur(10px)', duration: 1 }, 1.65).from('.hero-reveal', { opacity: 0, y: 24, stagger: .1, duration: .8 }, 1.6).from('.hero-visual', { opacity: 0, y: 45, rotationY: desktop ? -12 : 0, transformPerspective: 1200, duration: 1.2 }, 1.5);
          } else { introPlayed = true; loader.hidden = true; }
          /* Ambient aurora and ticket MotionPath timeline */
          const blobs = $$('.aurora'); blobs.forEach((b, i) => loop(gsap.to(b, { xPercent: i % 2 ? -14 : 15, yPercent: i % 2 ? 13 : -12, scale: 1.13, duration: 12 + i * 3, ease: 'sine.inOut', yoyo: true, repeat: -1 })));
          loop(gsap.to('.ticket-float', { y: -10, duration: 3.8, ease: 'sine.inOut', repeat: -1, yoyo: true }), $('.hero-visual'));
          const rows = $$('.life-row'), names = ['Pending', 'Accepted', 'In Progress', 'Completed'], status = $('.current-status'), dot = $('.travel-dot');
          const state = (i: number) => { rows.forEach((row, j) => row.classList.toggle('active', i === j)); status.textContent = names[i]; };
          const path = (a: number, b: number) => ({ path: $<SVGPathElement>('.life-line'), align: $<SVGPathElement>('.life-line'), alignOrigin: [.5, .5], start: a, end: b });
          gsap.set(dot, { opacity: 1, motionPath: path(0, 0) }); const lifecycle = gsap.timeline({ repeat: -1 });[1, 2, 3].forEach(i => lifecycle.to({}, { duration: 1.6 }).to(dot, { motionPath: path((i - 1) / 3, i / 3), duration: .65, ease: 'power2.inOut' }).to(status, { opacity: 0, y: -4, duration: .14 }).call(() => state(i)).fromTo(status, { y: 4, opacity: 0 }, { y: 0, opacity: 1, duration: .3, immediateRender: false })); lifecycle.to({}, { duration: 2 }).to(dot, { opacity: 0, duration: .2 }).call(() => state(0)).set(dot, { motionPath: path(0, 0) }).to(dot, { opacity: 1, duration: .3 }); loop(lifecycle, $('.hero-visual')); clean.push(() => state(0));
          /* Scroll progress and floating nav */
          gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .2 } });
          const shrink = gsap.to(nav, { scale: desktop ? .96 : 1, y: -3, duration: .35, paused: true, ease: 'power3.out' }); ScrollTrigger.create({ start: 24, end: 'max', onEnter: () => shrink.play(), onLeaveBack: () => shrink.reverse() });
          /* Horizontal story: pin only if the content actually fits */
          const problem = $('.problem-pin'), track = $('.problem-track'), shells = $$('.problem-shell');
          if (desktop && tall) {
            body.classList.add('horizontal-ready'); const dist = () => Math.max(1, track.scrollWidth - $('.problem-viewport').clientWidth); const horizontal = gsap.to(track, { xPercent: () => -100 * dist() / track.offsetWidth, ease: 'none', scrollTrigger: { trigger: problem, start: 'top 108px', end: () => '+=' + Math.max(950, dist() * 1.1), pin: true, scrub: .75, anticipatePin: 1, invalidateOnRefresh: true, onUpdate: self => { $('.story-index').textContent = String(1 + Math.round(self.progress * 2)).padStart(2, '0'); gsap.set('.story-fill', { scaleX: self.progress }); }, onLeave: () => scoped(() => gsap.to(blobs, { opacity: i => i === 3 ? .22 : .33, duration: 1, overwrite: true })), onLeaveBack: () => scoped(() => gsap.to(blobs, { opacity: i => i === 3 ? .22 : .33, duration: 1, overwrite: true })) } });
            shells.forEach((shell, i) => { const card = $('.problem-card', shell); gsap.fromTo(card, { scale: .94, opacity: .65 }, { scale: 1, opacity: 1, ease: 'none', scrollTrigger: { trigger: shell, containerAnimation: horizontal, start: 'left 95%', end: 'center center', scrub: true } }); ScrollTrigger.create({ trigger: shell, containerAnimation: horizontal, start: 'left 68%', end: 'right 32%', onToggle: self => { if (self.isActive) scoped(() => gsap.to(blobs, { opacity: j => j === i ? .48 : .14, duration: 1, overwrite: true })); } }); });
          } else { gsap.set(shells, { opacity: 0, y: 24 }); ScrollTrigger.batch(shells, { start: 'top 94%', once: true, onEnter: b => scoped(() => gsap.to(b, { opacity: 1, y: 0, stagger: .12, duration: .7 })) }); }
          clean.push(() => { $('.story-index').textContent = '01'; });
          /* Vertical workflow scrub */
          const stage = $('.workflow-stage'), steps = $$('.step-card'), stepRows = $$('.workflow-row'); const activeStep = (i: number) => stepRows.forEach((r, j) => r.classList.toggle('active', i === j));
          if (desktop && tall && stage.offsetHeight < innerHeight - 125) { const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: stage, start: 'top 108px', end: '+=1350', pin: true, scrub: .7, anticipatePin: 1, onUpdate: s => activeStep(Math.min(2, Math.floor(s.progress * 3))) } }); tl.from('.workflow-fill', { scaleY: 0, duration: 3 }, 0); steps.forEach((card, i) => { const number = $('.step-number', card), c = { n: 0 }; tl.from(card, { x: i % 2 ? 55 : -55, opacity: .3, filter: 'blur(8px)', duration: .8 }, i).to(c, { n: i + 1, snap: { n: 1 }, duration: .7, onUpdate: () => number.textContent = String(c.n).padStart(2, '0') }, i); if (i < 2) tl.to(card, { opacity: .72, scale: .985, duration: .2 }, i + .95); }); }
          else { gsap.from('.workflow-fill', { scaleY: 0, ease: 'none', scrollTrigger: { trigger: '.workflow-timeline', start: 'top 90%', end: 'bottom 65%', scrub: .5 } }); steps.forEach(card => gsap.from(card, { y: 25, opacity: 0, duration: .65, scrollTrigger: { trigger: card, start: 'top 94%', once: true } })); }
          clean.push(() => { activeStep(-1); $$('.step-number').forEach(n => n.textContent = (n.dataset.step || '0').padStart(2, '0')); });
          /* Active nav underline, created after pinning */
          const navLinks = $$<HTMLAnchorElement>('.nav-links a'), indicator = $('.nav-indicator'), home = indicator.parentElement!; let current: HTMLAnchorElement | null = null, indicatorAnim: gsap.core.Timeline | undefined;
          function setActive(link: HTMLAnchorElement | null) { if (link === current) return; indicatorAnim?.kill(); const state = !indicator.hidden && desktop ? Flip.getState(indicator) : null; navLinks.forEach(a => a.removeAttribute('aria-current')); current = link; if (!link) { indicator.hidden = true; return; } link.appendChild(indicator); indicator.hidden = false; link.setAttribute('aria-current', 'location'); if (state) scoped(() => { indicatorAnim = Flip.from(state, { duration: .35, ease: 'power3.out' }); }); }
          navLinks.forEach(a => ScrollTrigger.create({ trigger: $(a.hash), start: 'top 45%', end: 'bottom 45%', onToggle: s => { if (s.isActive) setActive(a); } })); ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom 45%', onEnterBack: () => setActive(null) }); clean.push(() => { indicatorAnim?.kill(); home.appendChild(indicator); indicator.hidden = true; navLinks.forEach(a => a.removeAttribute('aria-current')); });
          /* SplitText word and paragraph reveals */
          $$('.section-heading h2,.cta-content h2').forEach(h => { const s = split(h, { type: 'words', mask: 'words' }); gsap.from(s.words, { yPercent: 110, skewY: 5, opacity: 0, filter: 'blur(5px)', duration: .8, stagger: .04, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 93%', once: true }, onComplete: () => s.revert() }); });
          $$('.cta-content p').forEach(p => { const s = split(p, { type: 'lines', mask: 'lines' }); gsap.from(s.lines, { yPercent: 100, opacity: 0, stagger: .1, duration: .7, scrollTrigger: { trigger: p, start: 'top 95%', once: true }, onComplete: () => s.revert() }); });
          /* Bento batch reveals and SVG stroke drawing */
          const features = $$('.feature-card'); gsap.set(features, { opacity: 0, y: 22, clipPath: 'inset(0 0 100% 0 round 26px)' }); ScrollTrigger.batch(features, { start: 'top 94%', once: true, onEnter: b => scoped(() => gsap.to(b, { opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0 round 26px)', duration: .8, stagger: .12, ease: 'power3.out', onComplete: () => gsap.set(b, { clearProps: 'clipPath' }) })) });
          features.forEach(c => $$<SVGGeometryElement>('.feature-icon path', c).forEach(p => { const l = p.getTotalLength(); gsap.fromTo(p, { strokeDasharray: l, strokeDashoffset: l }, { strokeDashoffset: 0, duration: 1, scrollTrigger: { trigger: c, start: 'top 88%', once: true } }); }));
          /* Dual marquee, scroll velocity and hover slowdown */
          const marqueeTweens = $$('.marquee-track').map(t => { const reverse = t.dataset.dir === '-1', a = gsap.fromTo(t, { xPercent: reverse ? -50 : 0 }, { xPercent: reverse ? 0 : -50, duration: 32, repeat: -1, ease: 'none' }); loop(a, t.parentElement); return a; }); let hovering = false, speedTween: gsap.core.Tween | undefined;
          const speed = (n: number) => { if (paused) return; scoped(() => { speedTween?.kill(); speedTween = gsap.to(marqueeTweens, { timeScale: hovering ? .25 : n, duration: .35, overwrite: true }); }); };
          ScrollTrigger.create({ trigger: '.marquees', start: 'top bottom', end: 'bottom top', onUpdate: s => speed(1 + Math.min(2.5, Math.abs(s.getVelocity()) / 1200)) }); const resetSpeed = () => speed(1); ScrollTrigger.addEventListener('scrollEnd', resetSpeed); clean.push(() => { speedTween?.kill(); ScrollTrigger.removeEventListener('scrollEnd', resetSpeed); }); if (desktop) { on($('.marquees'), 'mouseenter', () => { hovering = true; speed(.25); }); on($('.marquees'), 'mouseleave', () => { hovering = false; speed(1); }); }
          /* Trade tiles: native details + Flip */
          const trades = $$<HTMLDetailsElement>('.trade-tile'); gsap.from(trades, { y: 22, opacity: 0, scale: .95, duration: .65, stagger: { grid: 'auto', from: 'center', amount: .6 }, scrollTrigger: { trigger: '.trades-grid', start: 'top 94%', once: true } });
          trades.forEach(tile => { let hoverOpened = false; const icon = $('.icon', tile), name = $('.trade-name', tile), desc = $('.trade-description', tile), summary = $('summary', tile); let animation: gsap.core.Timeline | undefined; function expand(open: boolean) { if (tile.open === open) return; animation?.kill(); const before = Flip.getState([icon, name]); tile.open = open; scoped(() => { animation = Flip.from(before, { duration: .35, scale: true, ease: 'power3.out' }); if (open) gsap.fromTo(desc, { opacity: 0, y: 7 }, { opacity: 1, y: 0, duration: .3 }); }); } on(summary, 'click', e => { e.preventDefault(); if (hoverOpened) { hoverOpened = false; return; } expand(!tile.open); }); if (desktop) { on(tile, 'mouseenter', () => { if (!tile.open) { hoverOpened = true; expand(true); } }); on(tile, 'mouseleave', () => { if (hoverOpened) { hoverOpened = false; expand(false); } }); } clean.push(() => { animation?.kill(); if (hoverOpened) tile.open = false; }); });
          /* Proof counters + rings */
          $$('.metric-number').forEach(n => { const target = Number(n.dataset.count), c = { n: 0 }; gsap.to(c, { n: target, snap: { n: 1 }, duration: 1.3, ease: 'power2.out', scrollTrigger: { trigger: n, start: 'top 92%', once: true }, onUpdate: () => n.textContent = String(c.n).padStart(2, '0') }); clean.push(() => n.textContent = String(target).padStart(2, '0')); });
          $$('.metric-ring').forEach(r => gsap.fromTo(r, { scale: .65, opacity: .2 }, { scale: 1.12, opacity: 1, ease: 'none', scrollTrigger: { trigger: r.parentElement, start: 'top bottom', end: 'bottom 50%', scrub: .6 } }));
          /* Final aurora and masked footer */
          gsap.fromTo('.cta-aurora', { scale: .65, opacity: .25 }, { scale: 1.2, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.deploy', start: 'top bottom', end: 'center center', scrub: .7 } }); gsap.from('.cta-actions', { y: 22, opacity: 0, duration: .7, scrollTrigger: { trigger: '.cta-actions', start: 'top 95%', once: true } });
          const word = split($('.footer-wordmark'), { type: 'chars', mask: 'chars', aria: 'none' }); gsap.from(word.chars, { yPercent: 125, rotation: 4, stagger: .06, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.footer-wordmark', start: 'top 98%', once: true }, onComplete: () => word.revert() });
          /* Desktop-only magnetic pointer effects and parallax */
          if (desktop) {
            gsap.to('.hero-bg img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } }); $$('.metric-card').forEach(card => { const d = 20 * Number(card.dataset.speed); gsap.fromTo(card, { y: d }, { y: -d, ease: 'none', scrollTrigger: { trigger: '.metrics', start: 'top bottom', end: 'bottom top', scrub: .7 } }); });
            const ax = gsap.quickTo('.ambient', 'x', { duration: 1.6, ease: 'power3.out' }), ay = gsap.quickTo('.ambient', 'y', { duration: 1.6, ease: 'power3.out' }); on(window, 'pointermove', e => { if (e.pointerType === 'mouse' && !paused) { ax((e.clientX / innerWidth - .5) * 28); ay((e.clientY / innerHeight - .5) * 28); } }, { passive: true });
            $$('.magnetic').forEach(b => { let bounds: DOMRect | null = null; const x = gsap.quickTo(b, 'x', { duration: .4 }), y = gsap.quickTo(b, 'y', { duration: .4 }); on(b, 'mouseenter', () => { bounds = b.getBoundingClientRect(); }); on(b, 'mousemove', e => { if (bounds) { x(gsap.utils.clamp(-12, 12, (e.clientX - bounds.left - bounds.width / 2) * .22)); y(gsap.utils.clamp(-8, 8, (e.clientY - bounds.top - bounds.height / 2) * .25)); } }); on(b, 'mouseleave', () => { bounds = null; x.tween.pause(); y.tween.pause(); scoped(() => gsap.to(b, { x: 0, y: 0, duration: .7, ease: 'elastic.out(1,.45)', overwrite: 'auto' })); }); });
            function tilt(card: HTMLElement, light?: HTMLElement) { let rect: DOMRect | null = null; gsap.set(card, { transformPerspective: 1300 }); const rx = gsap.quickTo(card, 'rotationX', { duration: .5 }), ry = gsap.quickTo(card, 'rotationY', { duration: .5 }); let lx: ReturnType<typeof gsap.quickTo> | undefined, ly: ReturnType<typeof gsap.quickTo> | undefined, lo: ReturnType<typeof gsap.quickTo> | undefined; if (light) { lx = gsap.quickTo(light, 'x', { duration: .35 }); ly = gsap.quickTo(light, 'y', { duration: .35 }); lo = gsap.quickTo(light, 'opacity', { duration: .3 }); } on(card, 'mouseenter', () => { rect = card.getBoundingClientRect(); card.style.willChange = 'transform'; lo?.(1); }); on(card, 'mousemove', e => { if (!rect) return; const x = e.clientX - rect.left, y = e.clientY - rect.top; rx(-(y / rect.height - .5) * 7); ry((x / rect.width - .5) * 8); lx?.(x - 170); ly?.(y - 170); }); on(card, 'mouseleave', () => { rect = null; rx(0); ry(0); lo?.(0); card.style.removeProperty('will-change'); }); clean.push(() => card.style.removeProperty('will-change')); }
            tilt($('.ticket-panel')); features.forEach(c => tilt(c, $<HTMLElement>('.spotlight', c)));
            const dot = $('.cursor-dot'), ring = $('.cursor-ring'); dot.hidden = ring.hidden = false; gsap.set([dot, ring], { xPercent: -50, yPercent: -50 }); const dx = gsap.quickTo(dot, 'x', { duration: .12 }), dy = gsap.quickTo(dot, 'y', { duration: .12 }), rx = gsap.quickTo(ring, 'x', { duration: .35 }), ry = gsap.quickTo(ring, 'y', { duration: .35 }), rs = gsap.quickTo(ring, 'scale', { duration: .25 }), op = gsap.quickTo([dot, ring], 'opacity', { duration: .2 }); on(window, 'pointermove', e => { if (e.pointerType !== 'mouse') { op(0); return; } dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); op(1); rs((e.target as Element | null)?.closest('a,button,summary') ? 1.8 : 1); }, { passive: true }); on(root, 'pointerleave', () => op(0)); on(window, 'blur', () => op(0));
          }
          /* Pause ambient loops, including offscreen and hidden-tab loops */
          motion.hidden = false; const motionLabel = () => { motion.textContent = paused ? 'Resume ambient motion' : 'Pause ambient motion'; motion.setAttribute('aria-pressed', String(paused)); }; motionLabel(); on(motion, 'click', () => { paused = !paused; motionLabel(); sync(); }); on(document, 'visibilitychange', sync);
          if (window.IntersectionObserver) { const observer = new IntersectionObserver(entries => { entries.forEach(e => loops.forEach(l => { if (l.target === e.target) l.visible = e.isIntersecting; })); sync(); }, { rootMargin: '100px' }); loops.forEach(l => { if (l.target) observer.observe(l.target); }); clean.push(() => observer.disconnect()); } sync();
        });
      } catch (e) { console.error('Animation fallback', e); teardown(); }
      return teardown;
    });
  }
  /* Refresh after fonts, image loading and native disclosures */
  const fonts = document.fonts?.ready || Promise.resolve();
  const fontTimer = new Promise<void>(resolve => {
    const id = window.setTimeout(resolve, 550);
    native.signal.addEventListener('abort', () => { window.clearTimeout(id); resolve(); }, { once: true });
  });
  Promise.race([fonts, fontTimer]).then(() => { if (!disposedPage) { setup(); refresh(); } });
  fonts.then(refresh);
  $$<HTMLImageElement>('img').forEach(i => {
    if (!i.complete) {
      i.addEventListener('load', refresh, { once: true, signal: native.signal });
      i.addEventListener('error', refresh, { once: true, signal: native.signal });
    }
  });
  window.addEventListener('load', refresh, { once: true, signal: native.signal });
  $$('.trade-tile').forEach(t => t.addEventListener('toggle', refresh, { signal: native.signal }));
  return () => {
    disposedPage = true;
    native.abort();
    cancelAnimationFrame(raf);
    menuTween?.kill();
    mm?.revert();
    anchorTween?.kill();
    // Restore the document and overlay when leaving the React route.
    body.classList.remove('menu-open', 'horizontal-ready', 'workflow-pinned');
    body.classList.remove('nav-ready');
    $('#main-content').inert = false;
    $('.footer').inert = false;
    menu.hidden = true;
    gsap.set([menu, ...$$('.mobile-links a,.mobile-actions')], { clearProps: 'all' });
  };

}

export const LandingPage = memo(function LandingPage() {
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pageRef.current) return;
    return mountAnimations(pageRef.current);
  }, []);

  return (
    <div ref={pageRef} id="top" className="civicsolu-page">
      <style>{styles}</style>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Manrope:wght@400;500;600;700;800&family=Geist+Mono:wght@400;500;600&display=swap" />
      <a className="skip" href="#main-content">Skip to main content</a>
      <div className="ambient" aria-hidden="true"><span className="aurora"></span><span className="aurora"></span><span className="aurora"></span><span className="aurora"></span></div><div className="grain" aria-hidden="true"></div><div className="progress" aria-hidden="true"></div>
      <div className="cursor-dot" aria-hidden="true" hidden></div><div className="cursor-ring" aria-hidden="true" hidden></div>
      <div className="preloader" aria-hidden="true" hidden><div className="curtain left"></div><div className="curtain right"></div><div className="loader-inner"><svg viewBox="0 0 480 140"><text className="loader-stroke" x="240" y="110" textAnchor="middle">CivicSolu</text><text className="loader-fill-text" x="240" y="110" textAnchor="middle">CivicSolu</text></svg><div className="loader-meta mono"><span>Maintenance, reimagined.</span><span className="loader-counter">000</span></div><div className="loader-track"><div className="loader-bar"></div></div></div></div>
      {/*  Floating navbar  */}
      <header className="site-header"><nav className="nav-shell" aria-label="Main navigation"><a className="brand" href="#top" aria-label="CivicSolu home"><div onErrorCapture={(event) => { if (event.target instanceof HTMLImageElement) event.target.hidden = true; }}><CivicSoluLogo size="md" /></div></a><div className="nav-links"><a href="#problem">Problem</a><a href="#how-it-works">Workflow</a><a href="#features">Features</a><a href="#services">Trades</a><a href="#governance">Proof</a><span className="nav-indicator" aria-hidden="true" hidden></span></div><div className="nav-actions"><a className="btn secondary magnetic" href={APK_DOWNLOAD_PATH} download="CivicSolu.apk">App (.apk)<svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"></path></svg></a><Link className="btn secondary magnetic" to={SUPER_ADMIN_LOGIN_PATH}>Super Admin</Link><Link className="btn primary magnetic" to={MANAGER_LOGIN_PATH}>Manager Sign In<svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"></path></svg></Link></div><button className="menu-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-menu"><span></span><span></span></button></nav><nav id="mobile-menu" className="mobile-menu" aria-label="Mobile navigation" data-lenis-prevent=""><div className="mobile-links"><a href="#problem">Problem</a><a href="#how-it-works">Workflow</a><a href="#features">Features</a><a href="#services">Trades</a><a href="#governance">Proof</a></div><div className="mobile-actions"><a className="btn secondary magnetic" href={APK_DOWNLOAD_PATH} download="CivicSolu.apk">App (.apk)<svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"></path></svg></a><Link className="btn secondary magnetic" to={SUPER_ADMIN_LOGIN_PATH}>Super Admin Login</Link><Link className="btn secondary magnetic" to={MANAGER_SIGNUP_PATH}>Register Apartment</Link><Link className="btn primary magnetic" to={MANAGER_LOGIN_PATH}>Manager Sign In<svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"></path></svg></Link></div></nav></header>
      <main id="main-content" tabIndex={-1}>
        {/*  Hero  */}
        <section className="hero" aria-labelledby="hero-title"><div className="hero-bg" aria-hidden="true"><img src="/images/hero-bg.jpg" width="1920" height="1080" alt="" loading="lazy" decoding="async" onError={hideMissingImage} /></div><div className="container grid-12 hero-layout"><div className="hero-copy"><span className="hero-badge mono hero-reveal">Apartment Maintenance Operations</span><h1 id="hero-title"><span className="hero-title-line">Accountable <em className="green">repairs.</em></span><span className="hero-title-line">Zero duplicate <em className="accent hero-accent">dispatch.</em></span></h1><p className="hero-description hero-reveal">CivicSolu connects verified apartment residents, approved maintenance technicians, and property administrators on one synchronized FastAPI and mobile platform.</p><div className="hero-actions hero-reveal"><Link className="btn primary magnetic" to={MANAGER_LOGIN_PATH}>Manager Console<svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"></path></svg></Link><Link className="btn secondary magnetic" to={MANAGER_SIGNUP_PATH}>Register Apartment</Link><a className="btn secondary magnetic" href={APK_DOWNLOAD_PATH} download="CivicSolu.apk">Download App (.apk)<svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"></path></svg></a><Link className="text-link" to={SUPER_ADMIN_LOGIN_PATH}>Super Admin Login <span aria-hidden="true">→</span></Link></div><div className="hero-meta mono hero-reveal"><span>Android APK Ready (v1.0.0)</span><span>10 Approved Service Trades</span><span>PostgreSQL RLS Enforced</span></div><button className="motion-toggle" type="button" aria-pressed="false" hidden>Pause ambient motion</button></div><div className="hero-visual"><div className="visual-orbit" aria-hidden="true"></div><div className="ticket-float"><article className="ticket-panel glass" aria-labelledby="ticket-title"><div className="ticket-top"><h2 id="ticket-title">Live Ticket Lifecycle</h2><span className="demo mono">Demo</span></div><div className="ticket-summary"><div><span className="mono green">Request / Lifecycle</span><p>Illustrative service request</p></div><span className="current-status" aria-hidden="true">Pending</span></div><div className="lifecycle"><svg className="life-path" viewBox="0 0 28 304" preserveAspectRatio="none" aria-hidden="true"><path className="life-line" d="M13.5 38 L13.5 266"></path><circle className="travel-dot" cx="0" cy="0" r="4"></circle></svg><ol className="life-list"><li className="life-row active"><span className="status-dot" aria-hidden="true"></span><div><StatusChip status="pending" compact /><p>Resident submits request</p></div><span className="mono life-index">01</span></li><li className="life-row"><span className="status-dot" aria-hidden="true"></span><div><StatusChip status="accepted" compact /><p>Exclusive provider acceptance</p></div><span className="mono life-index">02</span></li><li className="life-row"><span className="status-dot" aria-hidden="true"></span><div><StatusChip status="in_progress" compact /><p>Work underway on-site</p></div><span className="mono life-index">03</span></li><li className="life-row"><span className="status-dot" aria-hidden="true"></span><div><StatusChip status="completed" compact /><p>Verified completion</p></div><span className="mono life-index">04</span></li></ol></div><div className="ticket-footer mono"><span>Controlled state transitions</span><span>Illustrative demo</span></div></article></div><p className="visual-caption mono">Report. Connect. Resolve.</p></div></div></section>
        {/*  Problem  */}
        <section className="section" id="problem"><div className="container"><div className="problem-pin"><div className="section-heading"><span className="eyebrow mono">01 / The operational gap</span><h2>Scattered complaint channels break <em className="green">maintenance</em> accountability.</h2></div><div className="problem-viewport"><div className="problem-track"><div className="problem-shell"><article className="glass problem-card"><div className="card-top"><span className="mono">01 / Fragmentation</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8h12v12H8zM16 8V4H4v12h4"></path></svg></div><h3>Duplicate Resident Reports</h3><p>Calls, messages and disconnected complaint channels create fragmented records and repeated reports.</p><div className="solution"><span className="mono">Fixed by CivicSolu</span><p>Residents can join an existing shared issue and follow its central ticket and resolution history.</p></div></article></div><div className="problem-shell"><article className="glass problem-card"><div className="card-top"><span className="mono">02 / Coordination</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h6v6H2zM16 15h6v6h-6zM8 6h11v9M5 9v9h11"></path></svg></div><h3>Uncoordinated Technician Dispatch</h3><p>Competing assignments can send multiple technicians to the same request.</p><div className="solution"><span className="mono">Fixed by CivicSolu</span><p>Atomic provider claiming is designed to assign a ticket to one eligible provider.</p></div></article></div><div className="problem-shell"><article className="glass problem-card"><div className="card-top"><span className="mono">03 / Accountability</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H5v18h14V3h-3M8 2h8v4H8zM8 12h8M8 16h5"></path></svg></div><h3>Missing Resolution Accountability</h3><p>Without a shared history, it is difficult to determine who handled a request and whether it was resolved.</p><div className="solution"><span className="mono">Fixed by CivicSolu</span><p>Structured ticket states and auditable updates preserve a traceable record from report to completion.</p></div></article></div></div></div><div className="story-counter mono" aria-hidden="true"><span><span className="story-index">01</span> / 03</span><div className="story-rail"><div className="story-fill"></div></div><span>Problem → Resolution</span></div></div></div></section>
        {/*  Workflow  */}
        <section className="section" id="how-it-works"><div className="container"><div className="workflow-stage"><div className="section-heading"><span className="eyebrow mono">02 / Execution pipeline</span><h2>Three enforced steps from report to <em className="green">sign-off.</em></h2></div><div className="workflow-timeline"><div className="workflow-line" aria-hidden="true"><div className="workflow-fill"></div></div><div className="workflow-row"><span className="step-node" aria-hidden="true"></span><article className="glass step-card"><span className="step-number" data-step="1" aria-hidden="true">01</span><div><h3>Report</h3><strong>Verified Residents Submit</strong><p>Verified residents submit requests with categories, apartment location, priority and optional photos.</p></div></article><span className="step-label mono">Resident interface</span></div><div className="workflow-row"><span className="step-node" aria-hidden="true"></span><article className="glass step-card"><span className="step-number" data-step="2" aria-hidden="true">02</span><div><h3>Accept</h3><strong>Exclusive Provider Claim</strong><p>Eligible providers claim a ticket through a controlled assignment process.</p></div></article><span className="step-label mono">Provider assignment</span></div><div className="workflow-row"><span className="step-node" aria-hidden="true"></span><article className="glass step-card"><span className="step-number" data-step="3" aria-hidden="true">03</span><div><h3>Resolve</h3><strong>Tracked Execution &amp; Audit</strong><p>Assigned providers record work and completion; resident confirmation and status history support administrative review.</p></div></article><span className="step-label mono">Verified resolution</span></div></div></div></div></section>
        {/*  Features  */}
        <section className="section" id="features"><div className="container"><div className="section-heading"><span className="eyebrow mono">03 / System architecture</span><h2>Engineered for <em className="green">multi-role</em> apartment operations.</h2></div><div className="bento"><article className="glass feature-card"><span className="spotlight" aria-hidden="true"></span><div className="feature-orbit" aria-hidden="true"></div><div className="card-top"><svg className="icon feature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h16v11H4zM8 10V6a4 4 0 0 1 8 0v4M12 14v3"></path></svg><span className="mono">Concurrency / Locked</span></div><h3>Atomic Provider Claiming</h3><p>Controlled database-level assignment prevents competing maintenance providers from claiming the same available ticket.</p><div className="tags"><span>Atomic updates</span><span>Exclusive assignment</span><span>FastAPI</span></div></article><article className="glass feature-card"><span className="spotlight" aria-hidden="true"></span><div className="feature-orbit" aria-hidden="true"></div><div className="card-top"><svg className="icon feature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h14v11H2zM17 8h5v12h-5zM9 14v5M5 19h8M19 17h1"></path></svg><span className="mono">Sync / Real-time</span></div><h3>Cross-Platform Sync</h3><p>The resident and provider mobile interfaces share maintenance data and status updates with the admin web console.</p><div className="tags"><span>Android</span><span>Web console</span><span>Realtime</span></div></article><article className="glass feature-card"><span className="spotlight" aria-hidden="true"></span><div className="feature-orbit" aria-hidden="true"></div><div className="card-top"><svg className="icon feature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v16H3zM7 2v6M17 2v6M3 10h18m-13 5 3 3 5-5"></path></svg><span className="mono">Automation / Cron</span></div><h3>Preventive Maintenance</h3><p>Recurring building tasks, such as tank cleaning and lift servicing, support scheduled preventive maintenance.</p><div className="tags"><span>Scheduled jobs</span><span>Recurring tasks</span><span>Automation</span></div></article><article className="glass feature-card"><span className="spotlight" aria-hidden="true"></span><div className="feature-orbit" aria-hidden="true"></div><div className="card-top"><svg className="icon feature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6zM8 12l3 3 5-6"></path></svg><span className="mono">Security / PostgreSQL RLS</span></div><h3>Role-Isolated Access &amp; Row Level Security</h3><p>Verified authentication and PostgreSQL row-level policies restrict complaint details and attachments by role.</p><div className="tags"><span>PostgreSQL RLS</span><span>Role isolation</span><span>Authorization</span></div></article></div></div></section>
        {/*  Trades  */}
        <section className="section" id="services"><div className="container"><div className="section-heading"><span className="eyebrow mono">04 / Supported trades</span><h2>10 maintenance categories routed by <em className="green">trade approval.</em></h2></div></div><div className="marquees" aria-hidden="true"><div className="marquee-row"><div className="marquee-track" data-dir="1"><div className="marquee-group"><span>Plumbing</span><span>Electrical</span><span>Carpentry</span><span>Housekeeping</span><span>Elevator &amp; Lift</span><span>Security &amp; Intercom</span><span>HVAC &amp; Cooling</span><span>General Maintenance</span><span>Laundry</span><span>Civil Services</span></div><div className="marquee-group"><span>Plumbing</span><span>Electrical</span><span>Carpentry</span><span>Housekeeping</span><span>Elevator &amp; Lift</span><span>Security &amp; Intercom</span><span>HVAC &amp; Cooling</span><span>General Maintenance</span><span>Laundry</span><span>Civil Services</span></div></div></div><div className="marquee-row"><div className="marquee-track" data-dir="-1"><div className="marquee-group"><span>Civil Services</span><span>Laundry</span><span>General Maintenance</span><span>HVAC &amp; Cooling</span><span>Security &amp; Intercom</span><span>Elevator &amp; Lift</span><span>Housekeeping</span><span>Carpentry</span><span>Electrical</span><span>Plumbing</span></div><div className="marquee-group"><span>Civil Services</span><span>Laundry</span><span>General Maintenance</span><span>HVAC &amp; Cooling</span><span>Security &amp; Intercom</span><span>Elevator &amp; Lift</span><span>Housekeeping</span><span>Carpentry</span><span>Electrical</span><span>Plumbing</span></div></div></div></div><div className="container"><div className="trades-grid"><details className="glass trade-tile"><summary><span className="trade-index mono">01</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h13a4 4 0 0 1 4 4v3h-5v-3H3zM7 8V4m-3 0h6m8 13s-3 3-3 4a3 3 0 0 0 6 0c0-1-3-4-3-4z"></path></svg><span className="trade-name">Plumbing</span><span className="trade-plus" aria-hidden="true">+</span></summary><p className="trade-description">Water supply, leaks and drainage.</p></details><details className="glass trade-tile"><summary><span className="trade-index mono">02</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m13 2-9 12h7l-1 8 10-13h-7z"></path></svg><span className="trade-name">Electrical</span><span className="trade-plus" aria-hidden="true">+</span></summary><p className="trade-description">Lighting and electrical service requests.</p></details><details className="glass trade-tile"><summary><span className="trade-index mono">03</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 9-9m-2-5 4-4 7 7-4 4zM3 19l2 2 9-9-2-2z"></path></svg><span className="trade-name">Carpentry</span><span className="trade-plus" aria-hidden="true">+</span></summary><p className="trade-description">Doors, cabinetry and woodwork.</p></details><details className="glass trade-tile"><summary><span className="trade-index mono">04</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m14 3-5 11m-2-1 7 3-3 6-9-4zM5 17l7 3"></path></svg><span className="trade-name">Housekeeping</span><span className="trade-plus" aria-hidden="true">+</span></summary><p className="trade-description">Cleaning and common-area upkeep.</p></details><details className="glass trade-tile"><summary><span className="trade-index mono">05</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 2h18v20H3zM6 8h12v14M12 8v14m-5-17 2-2 2 2m2-1 2 2 2-2"></path></svg><span className="trade-name">Elevator &amp; Lift</span><span className="trade-plus" aria-hidden="true">+</span></summary><p className="trade-description">Lift service and inspection coordination.</p></details><details className="glass trade-tile"><summary><span className="trade-index mono">06</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6zM8 12l3 3 5-6"></path></svg><span className="trade-name">Security &amp; Intercom</span><span className="trade-plus" aria-hidden="true">+</span></summary><p className="trade-description">Building access and intercom servicing.</p></details><details className="glass trade-tile"><summary><span className="trade-index mono">07</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3"></path></svg><span className="trade-name">HVAC &amp; Cooling</span><span className="trade-plus" aria-hidden="true">+</span></summary><p className="trade-description">Ventilation and air-conditioning maintenance.</p></details><details className="glass trade-tile"><summary><span className="trade-index mono">08</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 6a6 6 0 0 0-8 8l-4 4 4 4 8-8a6 6 0 0 0 8-8l-5 5-4-4 5-5"></path></svg><span className="trade-name">General Maintenance</span><span className="trade-plus" aria-hidden="true">+</span></summary><p className="trade-description">Routine repairs and property upkeep.</p></details><details className="glass trade-tile"><summary><span className="trade-index mono">09</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2h16v20H4zM4 7h16M7 5h1m8 0h1M17 14a5 5 0 1 1-10 0 5 5 0 0 1 10 0z"></path></svg><span className="trade-name">Laundry</span><span className="trade-plus" aria-hidden="true">+</span></summary><p className="trade-description">Laundry and related equipment requests.</p></details><details className="glass trade-tile"><summary><span className="trade-index mono">10</span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 21h20M4 21V9h7v12m0-6h9v6M7 12v2m0 3v1m7-1h3M15 3v9m-5-6h12l-7-3"></path></svg><span className="trade-name">Civil Services</span><span className="trade-plus" aria-hidden="true">+</span></summary><p className="trade-description">Building surfaces and masonry maintenance.</p></details></div></div></section>
        {/*  Proof  */}
        <section className="section" id="governance"><div className="container"><div className="section-heading"><span className="eyebrow mono">05 / Platform facts</span><h2>Built on verifiable role isolation and <em className="green">auditability.</em></h2></div><div className="metrics"><article className="glass metric-card" data-speed="0.5"><span className="metric-ring" aria-hidden="true"></span><span className="metric-number" data-count="10" aria-hidden="true">10</span><h3><span className="sr-only">10 </span>Service Trades</h3><p>Approved maintenance categories.</p></article><article className="glass metric-card" data-speed="1"><span className="metric-ring" aria-hidden="true"></span><span className="metric-number" data-count="4" aria-hidden="true">04</span><h3><span className="sr-only">4 </span>Ticket States</h3><p>From submission to verified completion.</p></article><article className="glass metric-card" data-speed="0.65"><span className="metric-ring" aria-hidden="true"></span><span className="metric-number" data-count="4" aria-hidden="true">04</span><h3><span className="sr-only">4 </span>User Roles</h3><p>Super admin, apartment manager, provider and resident.</p></article></div><div className="placeholder"><div><strong className="mono">Reserved / Verified insights</strong><p>Future measured operational telemetry and verified customer testimonials will appear here when available. No synthetic statistics.</p></div><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H5v18h14V3h-3M8 2h8v4H8zM8 12h8M8 16h5"></path></svg></div></div></section>
        {/*  Final CTA  */}
        <section className="section deploy" id="deploy"><div className="cta-aurora" aria-hidden="true"></div><div className="container cta-content"><span className="eyebrow mono">06 / Deploy &amp; manage</span><h2>Start managing your<br /><em className="green">complex today.</em></h2><p>Bring residents, maintenance providers and property administrators together through one coordinated platform.</p><div className="cta-actions"><Link className="btn primary magnetic" to={MANAGER_LOGIN_PATH}>Manager Sign In<svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"></path></svg></Link><Link className="btn secondary magnetic" to={MANAGER_SIGNUP_PATH}>Register Apartment</Link><Link className="btn secondary magnetic" to={SUPER_ADMIN_LOGIN_PATH}>Super Admin</Link><a className="btn secondary magnetic" href={APK_DOWNLOAD_PATH} download="CivicSolu.apk">Download APK<svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"></path></svg></a></div></div></section>
      </main>
      {/*  Footer  */}
      <footer className="footer"><div className="container"><div className="footer-top"><div><a className="brand" href="#top" aria-label="CivicSolu home"><div onErrorCapture={(event) => { if (event.target instanceof HTMLImageElement) event.target.hidden = true; }}><CivicSoluLogo size="md" /></div></a><p>Accountable maintenance. Coordinated service. One operational source of truth.</p></div><nav className="footer-links" aria-label="Footer navigation"><a href="#problem">Problem</a><a href="#how-it-works">Workflow</a><a href="#features">Features</a><a href="#services">Trades</a><a href="#governance">Proof</a><Link to={MANAGER_LOGIN_PATH}>Manager Console</Link><Link to={MANAGER_SIGNUP_PATH}>Register Apartment</Link><Link to={SUPER_ADMIN_LOGIN_PATH}>Super Admin</Link><a href={APK_DOWNLOAD_PATH} download="CivicSolu.apk">Download App</a></nav></div><div className="footer-wordmark" aria-hidden="true">CivicSolu</div><div className="footer-bottom mono"><span>© <span id="year">2026</span> CivicSolu.</span><span>Maintenance, reimagined.</span><a href="#top">Back to top ↑</a></div></div></footer>
      {/*  Animation libraries  */}
    </div>
  );
});

export default LandingPage;
