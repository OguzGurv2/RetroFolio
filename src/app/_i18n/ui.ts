/**
 * Every word of the interface. Your own content lives in _config.
 * To add a language: copy the `en` block, translate it, then write a matching block in _config/portfolio.ts.
 */
import { OWNER } from "@/_config/owner";

const os = OWNER.osName;
const en = {
  scroll: "SCROLL DOWN", loading: "LOADING",
  nav: { about: "About", projects: "Projects", skills: "Skills", contact: "Contact" },
  win: { about: "ABOUT.exe", projects: "PROJECTS.exe", skills: "SKILLS.exe", contact: "CONTACT.exe" },
  textView: "Text view", roomView: "Back to the room", skip: "Skip to content",
  demo: "Live demo", code: "GitHub", findMe: "Find me at", project: "Project",
  endWin: "REWIND.exe", endTitle: "Be kind, rewind.",
  mail: "Send an e-mail", use: `Use ${os}`, look: "Look around", turn: "Turn your phone to look around the room.", top: "Rewind",
  min: "Minimise", close: "Close", photo: "On the wall",
  radio: "Boombox", mute: "Mute", unmute: "Unmute", next: "Next", stop: "Stop the music",
  exploreTip: "Drag the windows, click the links", exit: "Leave", rights: "All rights reserved.", lang: "Language", menu: "Sections", email: "E-mail",
  /** Drawn on the tube. */
  tube: {
    sys: [`Copyright (C) ${OWNER.name}. All rights reserved.`, "", "Checking system integrity ..... OK", "Loading user profiles ......... OK", "Mounting tape deck ............ OK", ""],
    user: "USERNAME", pass: "PASSWORD", head: "USER IDENTIFICATION", auth: ["Authenticating...", "Verifying credentials...", "Access granted."],
    demo: "LIVE DEMO", code: "GITHUB", start: "START", mail: "E-MAIL", insert: "INSERT TAPE", pick: "PICK A TAPE", shelf: "GO TO THE VHS SHELF", exit: "LEAVE",
    call: `CLICK THE SCREEN TO USE ${os}`,
  },
};
const tr: typeof en = {
  scroll: "AŞAĞI KAYDIR", loading: "YÜKLENİYOR",
  nav: { about: "Hakkımda", projects: "Projeler", skills: "Yetenekler", contact: "İletişim" },
  win: { about: "HAKKIMDA.exe", projects: "PROJELER.exe", skills: "YETENEKLER.exe", contact: "İLETİŞİM.exe" },
  textView: "Metin görünümü", roomView: "Odaya dön", skip: "İçeriğe geç",
  demo: "Canlı demo", code: "GitHub", findMe: "Bana ulaşın", project: "Proje",
  endWin: "BAŞA_SAR.exe", endTitle: "Lütfen başa sarınız.",
  mail: "E-posta gönder", use: `${os} kullan`, look: "Etrafa bak", turn: "Telefonu sağa sola çevir, odaya bak.", top: "Başa sar",
  min: "Küçült", close: "Kapat", photo: "Duvarda",
  radio: "Teyp", mute: "Sesi kapat", unmute: "Sesi aç", next: "Sonraki", stop: "Müziği durdur",
  exploreTip: "Pencereleri sürükle, linklere tıkla", exit: "Çık", rights: "Tüm hakları saklıdır.", lang: "Dil", menu: "Bölümler", email: "E-posta",
  tube: {
    sys: [`Telif Hakkı (C) ${OWNER.name}. Tüm hakları saklıdır.`, "", "Sistem kontrol ediliyor ....... TAMAM", "Kullanıcılar yükleniyor ....... TAMAM", "Teyp sürücüsü bağlanıyor ...... TAMAM", ""],
    user: "KULLANICI", pass: "ŞİFRE", head: "KULLANICI DOĞRULAMA", auth: ["Doğrulanıyor...", "Kimlik kontrol ediliyor...", "Erişim izni verildi."],
    demo: "CANLI DEMO", code: "GITHUB", start: "BAŞLAT", mail: "E-POSTA", insert: "KASETİ TAK", pick: "BİR KASET SEÇ", shelf: "VHS RAFINA GİT", exit: "ÇIK",
    call: `${os} İÇİN EKRANA TIKLA`,
  },
};
export const UI = { en, tr };
export type Locale = keyof typeof UI;
export const STORAGE_KEY = "retrofolio-locale";
