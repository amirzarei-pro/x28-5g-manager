# X28 5G Manager

Persian LuCI dashboard for the ZLT X28 running [community OpenWrt v1.4.0](https://github.com/mralinp/zlt-x28-openwrt/releases/tag/v1.4.0). Install the IPK from **System → Software → Upload Package**, then open **Network → 5G Manager**.

<div dir="rtl">

پنل فارسی مدیریت مودم ZLT X28 در محیط LuCI. وضعیت سیگنال، منبع اینترنت، مصرف منابع و مسیر VPN دستگاه‌ها را در یک صفحه ببینید. پنل دو تم روشن و تیره دارد و انتخاب شما را در همان مرورگر نگه می‌دارد.

**[دانلود مستقیم فایل نصب IPK](https://github.com/amirzarei-pro/x28-5g-manager/releases/download/v0.21.0/luci-app-x28-manager_0.21.0-1_aarch64_generic.ipk)** · [بستهٔ آفلاین ZIP](https://github.com/amirzarei-pro/x28-5g-manager/releases/download/v0.21.0/x28-manager-v0.21.0-offline.zip) · [راهنمای نصب فارسی](docs/INSTALL-fa.md) · [همهٔ انتشارها](https://github.com/amirzarei-pro/x28-5g-manager/releases)

از نسخهٔ `0.15.0-1`، مودم هنگام باز شدن پنل آخرین انتشار پایدار را از GitHub بررسی می‌کند. برای نصب نسخهٔ جدید یا هسته‌های مورد نیاز VPN، تأیید شما در پنل لازم است. [راهنمای به‌روزرسانی و نصب هسته‌ها](docs/INSTALL-fa.md#بهروزرسانی-از-داخل-پنل)

از نسخهٔ `0.17.0-1` به بعد، تنظیمات تأییدشدهٔ NR در ارتقا حفظ می‌شوند. اگر نسخهٔ `0.16.0-1` با NR فعال دارید، [روش انتقال یک‌باره](docs/INSTALL-fa.md#upgrade-016) را ببینید.

در **VPN ← هسته‌های VPN** دکمهٔ «بررسی به‌روزرسانی هسته‌ها» را بزنید. نسخه‌های جدید به‌صورت جداگانه و با تأیید شما نصب می‌شوند. [راهنمای به‌روزرسانی هسته‌ها](docs/GUIDE-fa.md#engine-updates)

## قبل از نصب

| وضعیت مودم | کار لازم |
| --- | --- |
| فرمور سازگار از قبل نصب شده | مستقیم سراغ نصب IPK بروید. نیازی به فلش دوباره نیست. |
| فرمور کارخانه‌ای ZLT | ابتدا مدل و سازگاری را در [پروژهٔ فرمور X28](https://github.com/mralinp/zlt-x28-openwrt) بررسی کنید. برای آماده‌سازی و نصب فرمور از [X28 Flasher](https://github.com/mralinp/x28-flasher) و دستورهای همان پروژه استفاده کنید. بعد از راه‌اندازی موفق OpenWrt به این راهنما برگردید. |
| OpenWrt عمومی یا نسخهٔ دیگر | پیش از نصب، نسخه و وابستگی‌های X28 را بررسی کنید. سازگاری این نسخه برای سایر فرمورها و همهٔ بازبینی‌های سخت‌افزاری تأیید نشده است. |

**نسخهٔ هدف** پروژهٔ [mralinp/zlt-x28-openwrt v1.4.0](https://github.com/mralinp/zlt-x28-openwrt/releases/tag/v1.4.0) بر پایهٔ OpenWrt 23.05.5 با معماری `aarch64_generic` و پروتکل `x28_mipc` روی رابط `wan` است. بسته به ابزارهای اختصاصی این فرمور از جمله `x28-mipc`، `x28-nrband` و `x28-telephony` نیاز دارد.

> **هشدار فلش** — نوشتن فرمور می‌تواند دستگاه را از کار بیندازد. قبل از آن [راهنمای بازیابی](https://github.com/mralinp/zlt-x28-openwrt/blob/v1.4.0/docs/RECOVERY.md) را بخوانید و پشتیبان کامل و تأییدشدهٔ همان مودم را در دو محل نگه دارید. اگر فلاشر سازگاری یا پشتیبان را تأیید نکرد، ادامه ندهید. فایل IPK را فقط در مدیریت بسته‌های LuCI نصب کنید.

## نصب در سه گام

۱. به مودم وصل شوید، وارد LuCI شوید و از تنظیمات نسخهٔ پشتیبان بگیرید. فایل **IPK** را از لینک بالا دریافت کنید. اگر ZIP گرفته‌اید، ابتدا آن را روی کامپیوتر باز کنید. گزینهٔ «Source code» برای توسعه‌دهندگان است.

۲. در **System → Software → Upload Package** فایل `luci-app-x28-manager_0.21.0-1_aarch64_generic.ipk` را انتخاب و نصب را تأیید کنید. اگر خطای وابستگی یا معماری دیدید، نصب را اجبار نکنید.

۳. یک بار از LuCI خارج شوید و دوباره وارد شوید. **Network → 5G Manager** را باز کنید. برای خواندن وضعیت لازم نیست تغییری اعمال کنید.

[نصب با SSH، بررسی SHA-256، ارتقا و حذف](docs/INSTALL-fa.md) · [راهنمای امکانات و محدودیت‌ها](docs/GUIDE-fa.md) · [دانلود پیش‌نمایش HTML](https://github.com/amirzarei-pro/x28-5g-manager/releases/download/v0.21.0/X28-5G-Manager-preview.html)

</div>

![نمای روشن پنل، سیگنال و انتخاب باندها با داده‌های نمایشی](docs/images/radio.png)

<div dir="rtl">

## امکانات

| بخش | کارکرد |
| --- | --- |
| شبکه و باندها | نمایش LTE و NR، وضعیت سیگنال، انتخاب باند و حالت رادیو، پروفایل‌ها و قفل سلول LTE |
| بهینه‌سازی | مقایسهٔ سیگنال بدون دانلود و تست سرعت با انتخاب منبع، سرویس و حجم دلخواه |
| منبع اینترنت | انتخاب دستی یا خودکار سیم‌کارت، کابل و وای‌فای، اسکن وای‌فای و اپراتورها |
| پیام‌ها | خواندن و ارسال پیامک و اجرای آزمایشی USSD با تأیید کاربر |
| منابع | پردازنده، حافظه، فضای ذخیره‌سازی و دما در صورت وجود حسگر |
| گزارش خطا | آزمون وضعیت مودم و دسترسی به GitHub، زمان، علت احتمالی و راهنمای فارسی، کپی یا ارسال اختیاری |
| [دسترسی از راه دور](docs/GUIDE-fa.md#remote) | افزونهٔ اختیاری با IPv4 ثابت عمومی سیم‌کارت، گواهی دستگاه، قفل موقت ورود، خروج خودکار و سوابق محدود |
| VPN | ورود لینک، اشتراک و فایل، استثناهای مسیریابی، انتخاب مسیر برای هر دستگاه و شبکه، نمایش IP خروجی |

[تصویر منبع اینترنت](docs/images/uplink.png) · [تصویر منابع مودم](docs/images/resources.png) · [تصویر VPN در تم تیره](docs/images/vpn-dark.png)

همهٔ تصاویر و فایل HTML از پیش‌نمایش محلی با دادهٔ نمایشی گرفته شده‌اند. فایل HTML را روی کامپیوتر باز کنید و اطلاعات واقعی را در آن وارد نکنید.

## ساعت مودم پس از راه‌اندازی

از نسخهٔ 0.10.2، پنل پیش از شروع شبکه و PassWall 2 ساعت را بررسی می‌کند. اگر زمان به سال ۲۰۱۰ بازگشته باشد، ساعت سخت‌افزاری یا زمان ذخیره‌شده به شروع Xray کمک می‌کند. برای ساعت دقیق همچنان به همگام‌سازی NTP نیاز دارید. [جزئیات بازیابی زمان](docs/INSTALL-fa.md#clock)

## محدودیت‌ها و حریم خصوصی

- کنترل SA، NSA و USSD آزمایشی است. دسترسی به بعضی گزینه‌ها به کتابخانهٔ مودم، اپراتور و پوشش بستگی دارد. اسکن اپراتور و تغییر شبکه ممکن است اینترنت را قطع کنند. آزمون خودکار در بخش پیشرفته می‌تواند ترافیک زیادی مصرف کند و رومینگ را روشن کند.
- امکانات VPN از PassWall 2 و Xray فرمور استفاده می‌کنند. برخی پروفایل‌ها به OpenVPN، OpenConnect یا Mihomo نیاز دارند. موتورهای جانبی، فرمور، فایل‌های اختصاصی سازنده و کانفیگ شخصی در این انتشار نیستند.
- برای نمایش IP عمومی، مودم هنگام باز کردن صفحه یا بررسی مجدد مسیرها ابتدا Cloudflare را بررسی می‌کند. فقط اگر یک مسیر پاسخ معتبر نگیرد، همان مسیر از [IPMYP ایران](https://ipmyp.ir/) استفاده می‌کند. هر سرویس IP خروجی درخواستی را که دریافت می‌کند می‌بیند. تست سرعت فقط با دکمهٔ شروع به Cloudflare، MyIPSpeed یا LibreSpeed وصل می‌شود. گزینهٔ خودکار زمان پاسخ Cloudflare و MyIPSpeed را مقایسه می‌کند. لینک اشتراک و اطلاعات اتصال روی مودم حساس‌اند. دسترسی مدیریتی را به شبکهٔ مورد اعتماد محدود کنید.
- هنگام [گزارش مشکل](https://github.com/amirzarei-pro/x28-5g-manager/issues)، مدل، نسخهٔ فرمور و مراحل بازتولید را بنویسید. رمز، کلید، لینک خصوصی، شمارهٔ سیم‌کارت، شناسه‌های دستگاه و فایل پشتیبان را منتشر نکنید.

## سازندگان و مجوز

این افزونه پروژه‌ای مستقل است. با سپاس از [mralinp](https://github.com/mralinp) و مشارکت‌کنندگان [فرمور ZLT X28](https://github.com/mralinp/zlt-x28-openwrt) و [X28 Flasher](https://github.com/mralinp/x28-flasher). این مخزن نسخهٔ رسمی آن پروژه‌ها یا محصول سازندهٔ مودم نیست.

کد با مجوز [GPL-2.0-only](LICENSE) و زیرمجموعهٔ فارسی قلم [Vazirmatn](https://github.com/rastikerdar/vazirmatn/tree/v33.003) با مجوز [SIL OFL 1.1](root/usr/share/x28-manager/OFL.txt) ارائه می‌شود.

</div>

## Build from source

Use Python 3, Clang with AArch64 support, and LLVM LLD (`ld.lld` on PATH or `LD_LLD` set to the linker path). No modem backup or vendor firmware files are needed to build the IPK.

```sh
python3 build.py
python3 bundle.py
```

The installable package, offline preview, ZIP and checksums are in `dist/`. See [local tests and feature notes](docs/GUIDE-fa.md) for verification. Never install a GitHub source archive as firmware.
