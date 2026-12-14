/* =========================================================================
   NRCP PR System: ICT Equipment Catalog tab
   Brand-neutral ICT specs with estimated PH market price ranges, a budget
   planner (MOOE / Capital Outlay), and "Add to PR Form", which puts the
   item into the next empty row of the Appendix 60 items table
   (App.addCatalogItem in script.js).
   To update prices: edit the lo/hi numbers in D below and BASE_DATE.
   ========================================================================= */
(function(){
const CATS=[["desk","Desktops"],["lap","Laptops"],["mon","Monitors & displays"],["prn","Printers & scanners"],["per","Peripherals"],["sto","Storage & memory"],["pwr","Power & powerbanks"],["net","Networking & AV"]];
const ICON={
 all:'<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
 desk:'<rect x="3" y="4" width="13" height="10" rx="1"/><path d="M7 18h5M9.5 14v4"/><rect x="18" y="5" width="3" height="13" rx="1"/>',
 lap:'<rect x="5" y="5" width="14" height="10" rx="1"/><path d="M3 18h18l-1.5-3h-15z"/>',
 mon:'<rect x="2" y="4" width="20" height="13" rx="1"/><path d="M8 21h8M12 17v4"/>',
 prn:'<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="8" rx="1"/><path d="M7 14h10v7H7z"/>',
 per:'<rect x="2" y="12" width="14" height="7" rx="1"/><path d="M5 15h1M8 15h1M11 15h1M6 17h6"/><rect x="18" y="10" width="4" height="9" rx="2"/><path d="M20 10V7a3 3 0 0 0-3-3"/>',
 sto:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 12h6M17 12h.01"/>',
 pwr:'<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M10 2h4M12.5 8l-2.5 4h4l-2.5 4"/>',
 net:'<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]||ICON.all}</svg>`;
const LV={Entry:"Basic",Standard:"Standard",Pro:"Advanced"};
const D=[
["d1","desk","Entry","Basic office desktop (complete set)",33000,42000,"set",1,"Encoding, email, web apps, document work.",["Processor: Intel Core i3 (14th Gen) / Core 3, or AMD Ryzen 3 (7000 series) or better","Memory: 8GB DDR5, expandable to at least 32GB","Storage: 512GB M.2 NVMe SSD","Graphics: integrated","Ports: at least 4 USB (2 USB 3.x), HDMI or DisplayPort, Gigabit LAN, audio jack","Wireless: Wi-Fi 6 and Bluetooth 5.x","Monitor: 21.5-inch Full HD (1920×1080) LED, HDMI","Input: USB keyboard and optical mouse, same brand as the unit","Operating system: Windows 11 Pro 64-bit, genuine, pre-installed"]],
["d2","desk","Standard","Standard office desktop (complete set)",50000,65000,"set",1,"Most staff: Office, multitasking, video calls, light design.",["Processor: Intel Core i5-14400 / Core 5, or AMD Ryzen 5 (7000 series) or better; at least 6 performance cores","Memory: 16GB DDR5-4800 or faster, expandable to at least 64GB","Storage: 512GB M.2 PCIe NVMe SSD (1TB preferred)","Graphics: integrated","Ports: at least 6 USB (incl. 1 USB-C), HDMI and DisplayPort, Gigabit LAN, audio","Wireless: Wi-Fi 6 or better and Bluetooth 5.x","Monitor: 23.8-inch Full HD IPS, at least 75Hz, HDMI and DisplayPort, VESA mount","Input: USB keyboard and optical mouse","Operating system: Windows 11 Pro 64-bit, genuine, pre-installed","Security: TPM 2.0"]],
["d3","desk","Pro","Workstation desktop with graphics card",105000,140000,"set",1,"Video editing, design, GIS, data analysis, AI tools.",["Processor: Intel Core i7 (14th Gen) / Core Ultra 7, or AMD Ryzen 7 (7000/9000 series) or better","Memory: 32GB DDR5, expandable to at least 128GB","Storage: 1TB M.2 PCIe 4.0 NVMe SSD + 2TB SATA HDD","Graphics: dedicated GPU with at least 8GB GDDR6/GDDR7","Power supply: at least 650W, 80 PLUS Bronze or better","Ports: front and rear USB 3.x incl. USB-C, HDMI and DisplayPort, Gigabit or 2.5GbE LAN","Wireless: Wi-Fi 6E and Bluetooth 5.3","Monitor: 27-inch QHD (2560×1440) IPS, height-adjustable","Input: USB keyboard and optical mouse","Operating system: Windows 11 Pro 64-bit, genuine, pre-installed"]],
["d4","desk","Standard","All-in-one desktop 23.8-inch",55000,72000,"unit",1,"Front desks and tight spaces; one cable, built-in camera.",["Form factor: all-in-one, 23.8-inch Full HD IPS display","Processor: Intel Core i5 (13th Gen or newer) / Core 5, or AMD Ryzen 5 or better","Memory: 16GB DDR5","Storage: 512GB M.2 NVMe SSD","Camera: built-in Full HD webcam with privacy shutter; built-in microphone and speakers","Ports: at least 4 USB incl. 1 USB-C, HDMI out, Gigabit LAN","Wireless: Wi-Fi 6 and Bluetooth 5.x","Input: keyboard and mouse included","Operating system: Windows 11 Pro 64-bit, genuine, pre-installed"]],
["d5","desk","Standard","Mini PC (system unit only)",38000,52000,"unit",1,"Behind-monitor installs, kiosks, signage, LED wall controllers.",["Form factor: mini PC, VESA-mountable, bracket included","Processor: Intel Core i5 / Core Ultra 5, or AMD Ryzen 5 or better","Memory: 16GB DDR5, expandable to at least 64GB","Storage: 512GB M.2 NVMe SSD","Display outputs: at least 2 (HDMI and/or DisplayPort / USB-C), dual-monitor capable","Ports: at least 4 USB incl. USB-C, Gigabit LAN","Wireless: Wi-Fi 6 and Bluetooth 5.x","Operating system: Windows 11 Pro 64-bit, genuine, pre-installed"]],
["l1","lap","Entry","Basic laptop 14–15.6-inch",28000,36000,"unit",1,"Field encoding, students/interns, light office work.",["Processor: Intel Core i3 / Core 3, or AMD Ryzen 3 or better","Memory: 8GB DDR4/DDR5 (16GB preferred)","Storage: 512GB M.2 NVMe SSD","Display: 14 to 15.6-inch Full HD (1920×1080) IPS, anti-glare","Camera: HD webcam with microphone","Ports: at least 2 USB-A, 1 USB-C, HDMI, audio jack","Wireless: Wi-Fi 6 and Bluetooth 5.x","Battery: at least 40Wh","Operating system: Windows 11 Pro 64-bit, genuine, pre-installed","Inclusions: AC adapter and laptop bag"]],
["l2","lap","Standard","Standard laptop 14–15.6-inch",42000,56000,"unit",1,"Mobile staff, presentations, hybrid work.",["Processor: Intel Core i5 (13th Gen or newer) / Core 5 / Core Ultra 5, or AMD Ryzen 5 (7000 series) or better","Memory: 16GB DDR5 / LPDDR5","Storage: 512GB M.2 PCIe NVMe SSD","Display: 14 to 15.6-inch Full HD or WUXGA IPS, anti-glare","Keyboard: backlit","Camera: Full HD (1080p) webcam with privacy shutter","Ports: at least 2 USB-A, 1 USB-C with charging and display out, HDMI","Wireless: Wi-Fi 6 or better and Bluetooth 5.x","Operating system: Windows 11 Pro 64-bit, genuine, pre-installed","Inclusions: AC adapter, laptop bag and mouse"]],
["l3","lap","Pro","Business laptop 14-inch",72000,98000,"unit",1,"Officials and IT staff: security features, long warranty, durable.",["Processor: Intel Core Ultra 5/7 (Series 2) or AMD Ryzen AI 5/7 PRO or better, with NPU","Memory: 16GB LPDDR5x (32GB preferred)","Storage: 512GB to 1TB M.2 PCIe 4.0 NVMe SSD","Display: 14-inch WUXGA (1920×1200) or higher, IPS, anti-glare, at least 300 nits","Security: TPM 2.0, fingerprint reader and/or IR camera, webcam shutter","Durability: tested to MIL-STD-810H","Ports: 2 Thunderbolt 4 / USB4, at least 1 USB-A, HDMI","Wireless: Wi-Fi 6E or Wi-Fi 7 and Bluetooth 5.3","Weight: not more than 1.5 kg","Operating system: Windows 11 Pro 64-bit, genuine, pre-installed"]],
["l4","lap","Pro","Laptop with graphics card 15.6–16-inch",72000,95000,"unit",1,"Video, multimedia, 3D, design work on the go.",["Processor: Intel Core i7 (H/HX series) or AMD Ryzen 7 (H/HS series) or better","Graphics: dedicated GPU with at least 8GB GDDR6/GDDR7","Memory: 16GB DDR5, expandable to 32GB","Storage: 1TB M.2 PCIe 4.0 NVMe SSD","Display: 15.6 to 16-inch Full HD+ IPS, at least 144Hz, 100% sRGB","Ports: USB-C with display out, at least 2 USB-A, HDMI, Gigabit LAN","Wireless: Wi-Fi 6 or better and Bluetooth 5.x","Operating system: Windows 11 Pro 64-bit, genuine, pre-installed","Inclusions: AC adapter and laptop bag"]],
["l5","lap","Pro","Premium ultralight laptop 13–14-inch",90000,125000,"unit",1,"Executives and frequent travel.",["Processor: Intel Core Ultra 7 (Series 2) or AMD Ryzen AI 7 or better, with NPU","Memory: 32GB LPDDR5x","Storage: 1TB M.2 PCIe 4.0 NVMe SSD","Display: 13 to 14-inch 2.8K or higher, OLED or IPS, at least 400 nits","Weight: not more than 1.3 kg","Battery: at least 60Wh, USB-C fast charging","Ports: 2 Thunderbolt 4 / USB4, HDMI or USB-C display out","Wireless: Wi-Fi 7 and Bluetooth 5.4","Operating system: Windows 11 Pro 64-bit, genuine, pre-installed"]],
["m1","mon","Entry","Monitor 21.5-inch Full HD",4800,6500,"unit",0,"Replacement or second screen for basic desks.",["Size: 21.5-inch","Resolution: Full HD 1920×1080","Panel: IPS or VA, at least 75Hz","Inputs: HDMI and VGA (DisplayPort preferred)","Mount: VESA 100×100","Inclusions: HDMI cable and power cable"]],
["m2","mon","Standard","Monitor 23.8-inch IPS Full HD",6500,9500,"unit",0,"Standard office second screen; dual-monitor setups.",["Size: 23.8-inch","Resolution: Full HD 1920×1080","Panel: IPS, at least 100Hz, 3-side borderless","Inputs: HDMI and DisplayPort","Ergonomics: tilt; height-adjustable stand preferred","Mount: VESA 100×100","Features: flicker-free, low blue light","Inclusions: HDMI or DisplayPort cable"]],
["m3","mon","Pro","Monitor 27-inch QHD with USB-C",14000,22000,"unit",0,"Design, spreadsheets, laptop docking with one cable.",["Size: 27-inch","Resolution: QHD 2560×1440","Panel: IPS, at least 99% sRGB","Inputs: HDMI, DisplayPort, USB-C with at least 65W power delivery","Built-in USB hub","Ergonomics: height, tilt, swivel and pivot adjustable stand","Mount: VESA 100×100"]],
["m4","mon","Pro","Commercial display 65-inch 4K",38000,65000,"unit",0,"Boardrooms, conference rooms, digital signage.",["Size: 65-inch","Resolution: 4K UHD 3840×2160","Use: commercial or signage grade, rated at least 16/7 operation","Inputs: at least 3 HDMI (1 with ARC), USB media playback","Control: RS-232 or LAN control","Mount: VESA, wall bracket included","Inclusions: remote control"]],
["p1","prn","Entry","Ink tank all-in-one printer",9500,11500,"unit",0,"Low-cost colour printing for small offices.",["Type: ink tank, all-in-one (print, scan, copy)","Print speed: at least 10 ipm black / 5 ipm colour (ISO)","Resolution: up to 5760×1440 dpi","Scanner: flatbed, at least 1200 dpi optical","Connectivity: USB and Wi-Fi / Wi-Fi Direct","Paper: A4, at least 100-sheet tray","Inclusions: one complete set of original ink bottles"]],
["p2","prn","Standard","Ink tank all-in-one with ADF and duplex",13500,19500,"unit",0,"Busy sections: multi-page scanning and two-sided printing.",["Type: ink tank, all-in-one (print, scan, copy; fax optional)","Duplex: automatic two-sided printing","ADF: at least 30-sheet automatic document feeder","Print speed: at least 15 ipm black / 8 ipm colour (ISO)","Connectivity: USB, Ethernet and Wi-Fi","Paper: A4/Legal, at least 250-sheet capacity preferred","Inclusions: one complete set of original ink bottles"]],
["p6","prn","Pro","A3 ink tank all-in-one",27500,32000,"unit",0,"Tarpaulin proofs, spreadsheets, A3 layouts.",["Type: ink tank, all-in-one (print, scan, copy)","Paper size: up to A3+ printing; A3 scanning preferred","Duplex: automatic two-sided printing (A4)","ADF: at least 35 sheets","Connectivity: USB, Ethernet and Wi-Fi","Inclusions: one complete set of original ink bottles"]],
["p3","prn","Standard","Monochrome laser printer, duplex, network",14000,24000,"unit",0,"High-volume black-and-white forms and memos.",["Type: monochrome laser","Print speed: at least 38 ppm (A4)","Duplex: automatic two-sided printing","Monthly duty cycle: at least 80,000 pages","Memory: at least 256MB","Connectivity: USB, Gigabit Ethernet, Wi-Fi preferred","Paper: 250-sheet tray + manual or multipurpose feeder","Inclusions: starter toner"]],
["p4","prn","Standard","Monochrome laser multifunction printer",22000,38000,"unit",0,"Shared print, scan-to-email/folder for a whole division.",["Type: monochrome laser multifunction (print, copy, scan; fax optional)","Print speed: at least 38 ppm (A4)","Duplex: automatic two-sided printing and scanning","ADF: at least 50 sheets","Scan: to email, network folder and USB","Display: colour touchscreen","Connectivity: USB, Gigabit Ethernet, Wi-Fi","Monthly duty cycle: at least 80,000 pages"]],
["p5","prn","Pro","Colour laser multifunction printer",38000,65000,"unit",0,"Reports, certificates and colour handouts at volume.",["Type: colour laser multifunction (print, copy, scan; fax optional)","Print speed: at least 30 ppm black and colour (A4)","Duplex: automatic two-sided printing and single-pass duplex scanning","ADF: at least 50 sheets","Display: colour touchscreen","Connectivity: USB, Gigabit Ethernet, Wi-Fi","Security: secure print / PIN release","Monthly duty cycle: at least 100,000 pages"]],
["p7","prn","Standard","Document scanner, sheet-fed duplex",24000,45000,"unit",0,"Records digitization (eRecords), batch scanning to PDF.",["Type: sheet-fed document scanner with ADF","Speed: at least 30 ppm / 60 ipm (A4, 300 dpi, colour, duplex)","ADF capacity: at least 50 sheets","Daily duty cycle: at least 4,000 sheets","Features: single-pass duplex, ultrasonic double-feed detection, blank page removal","Output: searchable PDF (OCR), TWAIN/ISIS drivers","Connectivity: USB 3.x (network preferred)"]],
["p8","prn","Entry","Flatbed scanner A4",5000,9000,"unit",0,"Photos, IDs, bound documents.",["Type: flatbed, A4","Optical resolution: at least 2400 dpi","Colour depth: 48-bit","Interface: USB","Software: scan-to-PDF with OCR"]],
["k1","per","Entry","Keyboard and mouse combo, wired",600,1300,"set",0,"Replacements for desktops.",["Type: wired USB keyboard and optical mouse set","Keyboard: full-size with numeric keypad, spill-resistant","Mouse: at least 1000 dpi, 3 buttons with scroll wheel"]],
["k2","per","Standard","Keyboard and mouse combo, wireless",1300,3000,"set",0,"Cleaner desks; laptop docking stations.",["Type: wireless keyboard and mouse set, single USB receiver (2.4GHz)","Keyboard: full-size with numeric keypad, spill-resistant","Mouse: at least 1000 dpi, 3 buttons with scroll wheel","Battery life: at least 12 months keyboard"]],
["k3","per","Standard","Webcam Full HD",1800,4000,"unit",0,"Video meetings for desktops.",["Resolution: Full HD 1080p at 30fps","Focus: autofocus","Audio: built-in noise-reducing microphone","Field of view: at least 78°","Privacy shutter; universal monitor clip and tripod thread","Interface: USB-A or USB-C, plug-and-play"]],
["k4","per","Standard","USB headset with microphone",1200,3500,"unit",0,"Calls, webinars, transcription.",["Type: over-ear or on-ear, stereo","Microphone: noise-cancelling boom mic","Interface: USB-A (USB-C adapter preferred)","Controls: in-line volume and mute"]],
["k5","per","Pro","Video conference all-in-one (camera, mic, speaker)",18000,55000,"unit",0,"Meeting rooms for hybrid meetings.",["Camera: 4K or 1080p with auto-framing, at least 90° field of view","Audio: built-in beamforming microphone array, pickup range at least 4 m; built-in speaker","Interface: USB (plug-and-play with common meeting apps)","Mount: wall/TV mount bracket included","Inclusions: remote control and cables"]],
["k6","per","Standard","USB-C docking station",4500,12000,"unit",0,"One-cable laptop desk setup.",["Upstream: USB-C / Thunderbolt with at least 85W power delivery","Video: dual display (HDMI and/or DisplayPort), up to 4K","Ports: at least 3 USB-A, 1 USB-C, Gigabit Ethernet, audio jack","Inclusions: power adapter"]],
["k7","per","Entry","Laptop backpack 15.6-inch",1000,2500,"pc",0,"Laptop issuance.",["Fits up to 15.6-inch laptop, padded compartment","Water-resistant material","At least 2 accessory pockets"]],
["s1","sto","Standard","External SSD 1TB",7500,11500,"unit",1,"Fast backup and file transfer.",["Capacity: 1TB","Interface: USB 3.2 Gen 2 (10Gbps), USB-C, with USB-C and USB-A cables","Read speed: up to 1,000 MB/s or better","Durability: shock-resistant"]],
["s2","sto","Entry","External hard drive 2TB",4800,7000,"unit",1,"Cheap bulk backups and archives.",["Capacity: 2TB","Interface: USB 3.2 Gen 1, bus-powered","Form factor: 2.5-inch portable","Includes backup software"]],
["s3","sto","Entry","USB flash drive 64GB",500,1000,"pc",1,"Document transfer, installers.",["Capacity: 64GB","Interface: USB 3.2 Gen 1","Read speed: at least 100 MB/s"]],
["s4","sto","Standard","Internal SSD 1TB NVMe",8500,14000,"pc",1,"Upgrading older PCs and laptops.",["Capacity: 1TB","Form factor: M.2 2280","Interface: PCIe 4.0 ×4 NVMe","Sequential read: at least 5,000 MB/s","Endurance: at least 600 TBW"]],
["s5","sto","Standard","RAM module 16GB DDR5",6500,10000,"pc",1,"Upgrading 8GB machines.",["Capacity: 16GB, single module","Type: DDR5, at least 4800 MT/s","Form factor: DIMM (desktop) or SO-DIMM (laptop), as specified per unit"]],
["s6","sto","Pro","Network storage (NAS), 4-bay with drives",55000,90000,"unit",1,"Shared drive and backup for a division.",["Bays: 4 × 3.5-inch SATA","Drives: 4 × 4TB NAS-grade HDD included","RAID: 0, 1, 5, 6, 10","Network: at least 2 × Gigabit or 1 × 2.5GbE","Features: snapshots, user quotas, Active Directory/LDAP, cloud backup","Memory: at least 4GB, expandable"]],
["u1","pwr","Entry","AVR 1000W",900,1800,"unit",0,"Basic voltage protection for one PC.",["Capacity: at least 1000W","Input voltage range: at least 150–260V","Outlets: at least 4","Protection: surge and over/under-voltage"]],
["u2","pwr","Standard","UPS 650VA line-interactive",3200,5000,"unit",0,"One PC; save work during brownouts.",["Capacity: at least 650VA / 360W","Topology: line-interactive with AVR","Outlets: at least 4 battery-backed","Backup time: at least 5 minutes at half load","Features: surge protection, audible alarm"]],
["u3","pwr","Pro","UPS 1500VA line-interactive",10000,17000,"unit",0,"Workstations, switches, small servers.",["Capacity: at least 1500VA / 900W","Topology: line-interactive with AVR, pure sine wave preferred","Outlets: at least 6 battery-backed","Display: LCD status","Interface: USB with shutdown software"]],
["b1","pwr","Entry","Powerbank 20,000mAh (phone/tablet)",900,1800,"pc",0,"Field staff, events, travel: charging phones and tablets.",["Capacity: at least 20,000mAh (at least 72Wh)","Output: at least 20W USB-C Power Delivery; at least 1 USB-A port","Ports: at least 2 outputs, can charge 2 devices at once","Display: LED or digital battery-level indicator","Safety: over-charge, over-discharge, short-circuit and temperature protection","Certification: airline carry-on compliant (below 100Wh)","Inclusions: USB-C cable"]],
["b2","pwr","Standard","Laptop powerbank 20,000mAh, 65–100W USB-C PD",1900,3500,"pc",0,"Charging laptops during brownouts, field work, events and long meetings.",["Capacity: at least 20,000mAh (at least 72Wh, below 100Wh for airline carry-on)","Output: USB-C Power Delivery at least 65W on a single port (100W preferred), able to charge a laptop","Ports: at least 2 USB-C and 1 USB-A, charges at least 3 devices at once","Input: USB-C fast recharge at least 45W","Display: digital battery-level and wattage display","Safety: over-charge, over-discharge, short-circuit and temperature protection","Inclusions: USB-C to USB-C cable rated at least 100W"]],
["u4","pwr","Entry","Surge protector, 6 outlets",800,1800,"pc",0,"Safe power strips for desks.",["Outlets: at least 6 universal","Surge rating: at least 1000 joules","Cord: at least 3 m, with on/off switch and circuit breaker"]],
["n1","net","Standard","Wi-Fi 6 access point, ceiling mount",6000,14000,"unit",0,"Office-wide wireless coverage.",["Standard: Wi-Fi 6 (802.11ax), dual-band","Throughput: at least AX1800","Power: 802.3af/at PoE","Management: controller or cloud managed, multiple SSIDs with VLAN","Capacity: at least 100 concurrent clients","Mount: ceiling/wall, kit included"]],
["n2","net","Entry","24-port Gigabit switch, unmanaged",6000,11000,"unit",0,"Expanding wired ports in a room.",["Ports: 24 × 10/100/1000 RJ45","Type: unmanaged, plug-and-play","Mount: 19-inch rack-mountable, brackets included","Switching capacity: at least 48 Gbps"]],
["n3","net","Pro","24-port Gigabit managed PoE+ switch",18000,40000,"unit",0,"Core/floor switch with VLANs, powering APs and cameras.",["Ports: 24 × Gigabit PoE+ + at least 2 SFP/SFP+ uplinks","PoE budget: at least 190W","Management: Layer 2+ managed (VLAN, QoS, LACP, SNMP), web and CLI","Mount: 19-inch rack-mountable"]],
["n4","net","Entry","Cat6 UTP cable, 305 m box",5500,10000,"box",0,"Structured cabling and new drops.",["Category: Cat6 UTP, 23 AWG, pure copper (no CCA)","Length: 305 m (1,000 ft) box","Jacket: PVC, with length markings"]],
["n5","net","Standard","Projector 4,000 lumens",30000,55000,"unit",0,"Training rooms, events.",["Brightness: at least 4,000 ANSI lumens","Resolution: WXGA (1280×800) native or higher, Full HD input supported","Contrast: at least 15,000:1","Inputs: 2 × HDMI, VGA, USB; wireless display preferred","Lamp/laser life: at least 10,000 hours (eco)","Inclusions: carrying bag, remote, HDMI cable"]]
].map(a=>({id:a[0],cat:a[1],tier:a[2],name:a[3],lo:a[4],hi:a[5],unit:a[6],mem:a[7],use:a[8],spec:a[9]}));
const KW={d1:"core i3 desktop",d2:"core i5 desktop",d3:"core i7 desktop rtx",d4:"all in one pc",d5:"mini pc",l1:"core i3 laptop",l2:"core i5 laptop 16gb",l3:"core ultra laptop",l4:"rtx laptop",l5:"core ultra 7 laptop oled",m1:"21.5 monitor",m2:"24 ips monitor",m3:"27 qhd monitor usb-c",m4:"65 inch commercial display",p1:"ink tank printer",p2:"ink tank printer adf",p6:"a3 ink tank printer",p3:"mono laser printer duplex",p4:"laser multifunction printer",p5:"color laser printer",p7:"document scanner adf",p8:"flatbed scanner",k1:"keyboard mouse combo",k2:"wireless keyboard mouse",k3:"1080p webcam",k4:"usb headset",k5:"conference camera speakerphone",k6:"usb-c docking station",k7:"laptop backpack",s1:"external ssd 1tb",s2:"external hdd 2tb",s3:"flash drive 64gb",s4:"nvme ssd 1tb",s5:"ddr5 16gb",s6:"nas 4 bay",u1:"avr 1000w",u2:"ups 650va",u3:"ups 1500va",u4:"surge protector",b1:"powerbank 20000mah",b2:"powerbank 20000mah 100w",n1:"wifi 6 access point",n2:"24 port gigabit switch",n3:"24 port poe managed switch",n4:"cat6 305m",n5:"projector 4000 lumens"};
const SUP={pcx:["PC Express",k=>"https://pcx.com.ph/search?q="+encodeURIComponent(k)],ncx:["Netcodex",k=>"https://netcodex.ph/?s="+encodeURIComponent(k)+"&post_type=product"],vil:["Villman",k=>"https://villman.com/"],laz:["LazMall",k=>"https://www.lazada.com.ph/catalog/?q="+encodeURIComponent(k)],eps:["Epson PH store",k=>"https://epson.com.ph/search/?text="+encodeURIComponent(k)],psd:["PS-DBM",k=>"https://ps-philgeps.gov.ph/"]};
const SUPCAT={desk:["pcx","vil","ncx","psd"],lap:["pcx","vil","ncx","psd"],mon:["pcx","vil","ncx","laz"],prn:["eps","pcx","ncx","vil"],per:["pcx","ncx","vil","laz"],sto:["pcx","ncx","vil","laz"],pwr:["pcx","ncx","laz","vil"],net:["pcx","ncx","laz","vil"]};
const sups=it=>(SUPCAT[it.cat]||[]).map(k=>({n:SUP[k][0],u:SUP[k][1](KW[it.id]||it.name)}));
// plain-language glossary
const GL=[[/\bSSD|NVMe/i,"SSD / NVMe","Fast storage chip. NVMe is the fastest kind. Makes boot-up and file opening quick."],[/\bHDD\b/i,"HDD","Spinning hard drive: slower but cheaper per terabyte. Good for archives."],[/DDR\d|LPDDR|Memory:/i,"RAM (DDR5)","Short-term memory. More RAM lets you keep more apps and tabs open without slowing down. 16GB is the comfortable minimum today."],[/Core i\d|Core \d|Core Ultra|Ryzen/i,"Processor (i3/i5/i7, Ryzen 3/5/7)","The computer's brain. Higher number = faster: 3 for basic, 5 for most staff, 7 for heavy work."],[/\bNPU\b/i,"NPU","A built-in AI chip that runs features like live captions and background blur without slowing the laptop."],[/TPM/i,"TPM 2.0","Security chip required by Windows 11 for disk encryption and secure sign-in."],[/Wi-Fi \d/i,"Wi-Fi 6 / 6E / 7","Newer Wi-Fi standards: faster and better in crowded offices."],[/\bIPS\b/i,"IPS","Screen type with accurate colors and wide viewing angles."],[/Full HD|1920|QHD|4K|WUXGA|2\.8K/i,"Resolution (Full HD, QHD, 4K)","How sharp the screen is. Full HD is standard; QHD and 4K show more detail."],[/\d+Hz/i,"Refresh rate (Hz)","How smooth the screen moves. 75–100Hz is easier on the eyes than 60Hz."],[/sRGB/i,"sRGB","Color accuracy. 100% sRGB matters for design and photo work."],[/USB-C|Thunderbolt|USB4/i,"USB-C / Thunderbolt","Small reversible port. Thunderbolt/USB4 can carry charging, display and data on one cable."],[/Power Delivery|\bPD\b/i,"Power Delivery (PD)","USB-C fast-charging standard. 65W or higher can charge most laptops."],[/VESA/i,"VESA mount","Standard screw holes so a monitor or mini PC can go on a wall or arm."],[/\bADF\b|document feeder/i,"ADF","Automatic document feeder: scans or copies a stack of pages without lifting the lid."],[/[Dd]uplex|two-sided/i,"Duplex","Prints or scans both sides of the page automatically."],[/\bppm\b|\bipm\b/i,"ppm / ipm","Pages (or images) per minute: printing or scanning speed."],[/dpi/i,"dpi","Dots per inch: print or scan sharpness."],[/duty cycle/i,"Duty cycle","Maximum pages per month the machine is built for. Higher = tougher."],[/OCR/i,"OCR","Turns scanned pages into searchable, copyable text."],[/\bVA\b|line-interactive/i,"VA / line-interactive UPS","VA is UPS capacity. Line-interactive models also correct low or high voltage."],[/\bAVR\b/i,"AVR","Automatic voltage regulator: steadies power from the outlet."],[/mAh|Wh/i,"mAh / Wh","Battery capacity. Airlines allow powerbanks below 100Wh in carry-on."],[/PoE/i,"PoE","Power over Ethernet: the network cable also powers access points and cameras."],[/VLAN|Layer 2|managed/i,"Managed switch / VLAN","Lets IT split the network into separate groups for security and control."],[/Cat6/i,"Cat6","Network cable rated for Gigabit speeds. Pure copper lasts longer than CCA."],[/lumens/i,"Lumens","Projector brightness. 4,000+ works in lit rooms."],[/\bNAS\b|RAID/i,"NAS / RAID","Network storage box. RAID keeps files safe if one drive fails."],[/MIL-STD/i,"MIL-STD-810H","Durability test for drops, heat and dust."]];
const terms=it=>{const t=it.spec.join(" ")+" "+it.name;return GL.filter(g=>g[0].test(t)).slice(0,6)};
const facts=it=>it.spec.slice(0,3).map(l=>{let v=l.includes(":")?l.slice(l.indexOf(":")+1).trim():l;v=v.replace(/^at least /i,"").split(/[,;(]| or better| or /)[0].trim();return v.length>34?v.slice(0,32)+"…":v});


const BASE_DATE = 'Dec 14, 2026';
const LIM = 50000;            // unit cost line: below is MOOE, at or above is Capital Outlay
const OPTS_KEY = 'nrcp_ict_opts_v1';
const BUDGET_KEY = 'nrcp_ict_budget_v1';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const peso = n => '₱' + Math.round(n).toLocaleString('en-PH');
const pr = it => ({lo: it.lo, hi: it.hi});
const at = (it, b) => { const p = pr(it); return b === 'lo' ? p.lo : b === 'mid' ? (p.lo + p.hi) / 2 : b === 'hi10' ? p.hi * 1.1 : p.hi; };
const fund = v => v >= LIM ? 'co' : 'mooe';
const byId = id => D.find(x => x.id === id);
const catName = c => (CATS.find(x => x[0] === c) || [, c])[1];
const store = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};
const num = v => Math.max(0, Number(String(v).replace(/[^\d.]/g, '')) || 0);

function fundTag(it){
  const p = pr(it);
  if(p.lo < LIM && p.hi >= LIM) return `<span class="ict-tag co">MOOE or CO</span>`;
  return p.hi >= LIM ? `<span class="ict-tag co">Capital Outlay</span>` : `<span class="ict-tag mooe">MOOE</span>`;
}
function fundText(it){
  const p = pr(it);
  if(p.lo < LIM && p.hi >= LIM) return 'This item can fall on either side of ₱50,000. If your quotation is below ₱50,000 per unit it goes to MOOE; at ₱50,000 or more it goes to Capital Outlay.';
  return p.hi >= LIM ? '₱50,000 or more per unit, so it is charged to Capital Outlay (property, plant and equipment).'
                     : 'Below ₱50,000 per unit, so it is charged to MOOE (semi-expendable).';
}
const tags = (it, long) => `<span class="ict-tag lv">${LV[it.tier]}</span>${fundTag(it)}${it.mem ? `<span class="ict-tag up">${long ? 'Price rising (RAM/SSD shortage)' : 'Price rising'}</span>` : ''}`;

/* ---------------- catalog ---------------- */
let cat = 'all', fF = '', fL = '';
function renderTiles(){
  $('ictTiles').innerHTML = [['all', 'All equipment'], ...CATS].map(([k, n]) => {
    const its = k === 'all' ? D : D.filter(d => d.cat === k);
    const from = Math.min(...its.map(i => pr(i).lo));
    return `<button type="button" class="ict-tile" data-c="${k}" aria-pressed="${k === cat}">${svg(k)}<b>${esc(n)}</b><span>${its.length} items &middot; from ${peso(from)}</span></button>`;
  }).join('');
}
function card(it){
  const p = pr(it);
  return `<article class="ict-card">
 <button type="button" class="ict-open" data-open="${it.id}" aria-label="Details for ${esc(it.name)}">
  <span class="ict-meta">${tags(it)}</span>
  <h3>${esc(it.name)}</h3>
  <span class="ict-use">${esc(it.use)}</span>
  <span class="ict-price">${peso(p.lo)} &ndash; ${peso(p.hi)} <small>per ${it.unit}</small></span>
  <span class="ict-facts">${facts(it).map(f => `<span>${esc(f)}</span>`).join('')}</span>
 </button>
 <div class="ict-btns"><button type="button" class="btn btn-outline btn-sm" data-open="${it.id}">Details</button><button type="button" class="btn btn-primary btn-sm" data-add="${it.id}">+ Add to PR Form</button></div>
</article>`;
}
function renderList(){
  const q = $('ictQ').value.trim().toLowerCase().split(/\s+/).filter(Boolean), s = $('ictSort').value;
  const r = D.filter(it => (cat === 'all' || it.cat === cat) && (!fF || fund(pr(it).hi) === fF) && (!fL || it.tier === fL)
    && q.every(w => (it.name + ' ' + LV[it.tier] + ' ' + it.use + ' ' + catName(it.cat) + ' ' + it.spec.join(' ')).toLowerCase().includes(w)));
  $('ictShown').textContent = r.length + ' of ' + D.length + ' items';
  if(!r.length){ $('ictList').innerHTML = `<div class="ict-empty">Nothing matches. Try a shorter search word, or set Fund and Level back to All.</div>`; return; }
  if(s !== 'cat'){
    r.sort((a, b) => s === 'lo' ? pr(a).lo - pr(b).lo : pr(b).hi - pr(a).hi);
    $('ictList').innerHTML = `<div class="ict-grid">${r.map(card).join('')}</div>`;
    return;
  }
  $('ictList').innerHTML = CATS.filter(c => r.some(it => it.cat === c[0])).map(c => {
    const its = r.filter(it => it.cat === c[0]).sort((a, b) => pr(a).lo - pr(b).lo);
    return `<div class="ict-grp"><h3>${svg(c[0])}${esc(c[1])} <small>${its.length}</small></h3><div class="ict-grid">${its.map(card).join('')}</div></div>`;
  }).join('');
}

/* ---------------- add to the PR form ---------------- */
function warLine(){
  const w = $('ictWar').value;
  return w === '0' ? '' : `Warranty: ${w} year${w > 1 ? 's' : ''} on parts and labor, with service center in Metro Manila`;
}
function extraLine(){
  const e = $('ictExtra').value;
  return e === '1' ? "Inclusions: delivery, installation, configuration and testing at the end-user's site"
       : e === '2' ? "Inclusions: delivery to the end-user's site" : '';
}
// Item name in bold on the first line, then one bullet per spec line, using
// the form's own *bold* and "• " conventions so the printed Appendix 60
// shows it styled.
function description(it){
  const lines = [...it.spec, warLine(), extraLine()].filter(Boolean);
  return `*${it.name.toUpperCase()}*\n` + lines.map(l => '• ' + l).join('\n');
}
function addToPR(id){
  const it = byId(id);
  if(!it) return;
  const cost = Math.ceil(at(it, $('ictBasis').value) / 100) * 100;
  const row = App.addCatalogItem({unit: it.unit, description: description(it), qty: 1, unitCost: cost});
  const f = fund(cost) === 'co' ? 'Capital Outlay (₱50,000 and up)' : 'MOOE';
  App.showToast(`Added to PR Form, item row ${row + 1}: ${it.name}, ${peso(cost)}, ${f}.`);
}
function flash(b, text){
  const t = b.textContent;
  b.textContent = text || 'Added ✓';
  setTimeout(() => { b.textContent = t; }, 1400);
}

/* ---------------- details dialog ---------------- */
function openDetails(id){
  const it = byId(id);
  if(!it) return;
  const p = pr(it), tm = terms(it);
  $('ictDlgBody').innerHTML = `<div class="ict-dh"><button type="button" class="ict-x" data-close aria-label="Close">&times;</button>
  <div class="ict-meta">${tags(it, true)}</div>
  <h2 id="ictDlgTitle" class="serif">${esc(it.name)}</h2>
  <div class="ict-price">${peso(p.lo)} &ndash; ${peso(p.hi)} <small>per ${it.unit}</small></div></div>
 <div class="ict-db">
  <div><h3>Good for</h3><div>${esc(it.use)}</div></div>
  <div class="ict-fundbox"><b>Which fund?</b> ${fundText(it)}</div>
  <div><h3>Specifications (brand-neutral, PR-ready)</h3><ul>${it.spec.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
  ${tm.length ? `<div><h3>What these terms mean</h3><div class="ict-terms">${tm.map(g => `<div><b>${esc(g[1])}:</b> ${esc(g[2])}</div>`).join('')}</div></div>` : ''}
  <div><h3>Market scoping: where to canvass</h3><div class="ict-sup">${sups(it).map(x => `<a href="${x.u}" target="_blank" rel="noopener">${esc(x.n)} &#8599;</a>`).join('')}</div><p class="hint" style="margin:6px 0 0;">Get at least three quotations before setting the ABC.</p></div>
 </div>
 <div class="ict-dact"><button type="button" class="btn btn-outline" data-copy="${it.id}">Copy specs</button><button type="button" class="btn btn-primary" data-add="${it.id}">+ Add to PR Form</button></div>`;
  const d = $('ictDlg');
  try{ d.showModal(); }catch(e){ d.setAttribute('open', ''); }
}
function closeDetails(){
  const d = $('ictDlg');
  try{ d.close(); }catch(e){ d.removeAttribute('open'); }
}
async function copySpecs(id, btn){
  const it = byId(id);
  const t = it.name.toUpperCase() + '\n' + it.spec.map(l => '- ' + l).join('\n');
  try{ await navigator.clipboard.writeText(t); flash(btn, 'Copied ✓'); }
  catch(e){ flash(btn, 'Copy blocked'); }
}

/* ---------------- budget planner ---------------- */
const SEATS = [
  ['Basic desk', ['d1', 'u1'], 'Basic desktop set + AVR'],
  ['Standard desk', ['d2', 'u2', 'k4'], 'Standard desktop set + 650VA UPS + headset'],
  ['Design / power desk', ['d3', 'u3'], 'Workstation set + 1500VA UPS'],
  ['Mobile staff', ['l2', 'k6', 'm2', 'k2'], 'Standard laptop + dock + 24-inch monitor + wireless keyboard and mouse'],
  ['Business mobile', ['l3', 'k6', 'm3', 'k2'], 'Business laptop + dock + 27-inch USB-C monitor + wireless keyboard and mouse']];

function renderBudget(){
  const M = num($('ictBM').value), C = num($('ictBC').value), b = $('ictBBasis').value, c = $('ictBCat').value;
  store.set(BUDGET_KEY, [$('ictBM').value, $('ictBC').value, b, c]);
  $('ictMLeft').textContent = peso(M);
  $('ictCLeft').textContent = peso(C);
  $('ictSeats').innerHTML = SEATS.map(([n, ids, d]) => {
    let m = 0, co = 0;
    for(const id of ids){ const v = at(byId(id), b); fund(v) === 'co' ? co += v : m += v; }
    const k = Math.min(m ? Math.floor(M / m) : Infinity, co ? Math.floor(C / co) : Infinity), q = k === Infinity ? 0 : k;
    return `<div class="ict-seat"><b>${esc(n)}</b><span class="n">${q}</span><span class="d">${esc(d)}<br>Per seat: MOOE ${peso(m)} + CO ${peso(co)}${q ? '' : ' &middot; not enough budget'}</span></div>`;
  }).join('');
  const items = D.filter(it => c === 'all' || it.cat === c);
  const fit = (B, f) => {
    const r = items.map(it => ({it, v: at(it, b), lo: pr(it).lo}))
      .filter(o => fund(o.v) === f)
      .map(o => ({...o, q: Math.floor(B / o.v), ql: Math.floor(B / o.lo)}))
      .filter(o => o.ql > 0)
      .sort((x, y) => y.v - x.v);
    return r.length ? r.map(o => `<div class="ict-fit"><button type="button" data-open="${o.it.id}">${esc(o.it.name)}</button><span class="q ${o.q ? 'ok' : 'tight'}">${o.q ? o.q + ' ' + o.it.unit + (o.q > 1 ? 's' : '') : '1, if quoted low'}</span>
   <div class="ict-fitbar"><i style="width:${Math.min(100, Math.max(o.q, 1) * o.v / B * 100)}%"></i></div>
   <span class="s">${peso(o.v)} each &middot; ${o.q ? 'leaves ' + peso(B - o.q * o.v) : 'needs a quote near ' + peso(o.lo)}</span></div>`).join('')
      : `<p class="hint">${B ? 'Nothing here fits this fund.' : 'Enter a budget above.'}</p>`;
  };
  $('ictFitM').innerHTML = fit(M, 'mooe');
  $('ictFitC').innerHTML = fit(C, 'co');
}

/* ---------------- sub-tabs (Catalog / Budget planner) ---------------- */
function showSub(t){
  for(const b of document.querySelectorAll('#catalogView [data-sub]')) b.classList.toggle('active', b.dataset.sub === t);
  $('ictSubCatalog').hidden = t !== 'catalog';
  $('ictSubBudget').hidden = t !== 'budget';
  if(t === 'budget') renderBudget();
}

function init(){
  const view = $('catalogView');
  if(!view) return;
  $('ictCount').textContent = D.length;
  $('ictDate').textContent = BASE_DATE;
  $('ictBCat').innerHTML = `<option value="all">All categories</option>` + CATS.map(c => `<option value="${c[0]}">${c[1]}</option>`).join('');

  const o = store.get(OPTS_KEY, null);
  if(o){ $('ictBasis').value = o[0]; $('ictWar').value = o[1]; $('ictExtra').value = o[2]; }
  for(const id of ['ictBasis', 'ictWar', 'ictExtra'])
    $(id).addEventListener('change', () => store.set(OPTS_KEY, [$('ictBasis').value, $('ictWar').value, $('ictExtra').value]));

  const sb = store.get(BUDGET_KEY, null);
  if(sb){ $('ictBM').value = sb[0]; $('ictBC').value = sb[1]; $('ictBBasis').value = sb[2]; $('ictBCat').value = sb[3]; }

  $('ictTiles').addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if(!b) return;
    cat = b.dataset.c;
    for(const x of $('ictTiles').children) x.setAttribute('aria-pressed', x === b);
    renderList();
  });
  const seg = (id, fn) => $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return;
    for(const x of $(id).children) x.setAttribute('aria-pressed', x === b);
    fn(b.dataset.v);
    renderList();
  });
  seg('ictSegF', v => { fF = v; });
  seg('ictSegL', v => { fL = v; });
  $('ictQ').addEventListener('input', renderList);
  $('ictSort').addEventListener('change', renderList);

  // one delegated handler for the list, the budget planner and the dialog
  const click = e => {
    if(e.target.closest('[data-close]')){ closeDetails(); return; }
    const o = e.target.closest('[data-open]');
    if(o){ openDetails(o.dataset.open); return; }
    const a = e.target.closest('[data-add]');
    if(a){ addToPR(a.dataset.add); flash(a); return; }
    const c = e.target.closest('[data-copy]');
    if(c) copySpecs(c.dataset.copy, c);
  };
  view.addEventListener('click', click);
  $('ictDlg').addEventListener('click', e => { if(e.target === $('ictDlg')) closeDetails(); });

  view.querySelector('.ict-subtabs').addEventListener('click', e => {
    const b = e.target.closest('[data-sub]'); if(b) showSub(b.dataset.sub);
  });
  for(const id of ['ictBM', 'ictBC']){
    $(id).addEventListener('input', renderBudget);
    $(id).addEventListener('blur', e => { e.target.value = num(e.target.value).toLocaleString('en-PH'); });
  }
  for(const id of ['ictBBasis', 'ictBCat']) $(id).addEventListener('change', renderBudget);
  for(const qk of view.querySelectorAll('.ict-quick')) qk.addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return;
    $(qk.dataset.for).value = (+b.dataset.v).toLocaleString('en-PH');
    renderBudget();
  });

  renderTiles();
  renderList();
}

document.addEventListener('DOMContentLoaded', init);
})();
