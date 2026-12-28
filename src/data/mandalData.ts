export interface VillageOption {
  en: string;
  te: string;
}

export const SHALIGOURARAM_VILLAGES: VillageOption[] = [
  { en: 'Adlur (Adloor)', te: 'అడ్లూరు' },
  { en: 'Akaram', te: 'ఆకారం' },
  { en: 'Ambaripet', te: 'అంబారిపేట' },
  { en: 'Baironi Banda (Bairavunibanda)', te: 'బైరోని బండ (బైరవునిబండ)' },
  { en: 'Chittalur (Chithaloor)', te: 'చిత్తలూరు' },
  { en: 'Gurijala (Gurajala)', te: 'గురిజాల (గురజాల)' },
  { en: 'Itukula Pahad (Itukulapad)', te: 'ఇటుకుల పహాడ్ (ఇటుకులపాడ్)' },
  { en: 'Madaram Kalan (Madharam)', te: 'మాదారం కలాన్ (మాధారం)' },
  { en: 'Manimadde', te: 'మణిమద్దె' },
  { en: 'Nulagadda Kothapalle (Ng Kothapally)', te: 'నులగడ్డ కొత్తపల్లె' },
  { en: 'Patha Kondaram', te: 'పాత కొండారం' },
  { en: 'Perka Kondaram', te: 'పెర్క కొండారం' },
  { en: 'Ramanujapuram', te: 'రామానుజపురం' },
  { en: 'Sali Lingotam (Shalilingotam)', te: 'శాలిలింగోటం' },
  { en: 'Saligouraram (4 Grama Panchayats)', te: 'శాలిగౌరారం (4 గ్రామ పంచాయతీలు)' },
  { en: 'Thakkedla Pahad (Thakkellapad)', te: 'తక్కెడ్ల పహాడ్ (తక్కెళ్ళపాడ్)' },
  { en: 'Tudimidi (Thudimidi)', te: 'తుడిమిడి' },
  { en: 'Uppalancha', te: 'ఉప్పలంచ' },
  { en: 'Utukur / Utkoor (Bandemeedagudem, Vootkur)', te: 'ఊటుకూరు (బండమీదగూడెం)' },
  { en: 'Vaddi Pamula (Thakkellapad)', te: 'వడ్డి పాముల (తక్కెళ్ళపాడ్)' },
  { en: 'Vallala', te: 'వల్లాల' },
  { en: 'Vangamarthi', te: 'వంగమర్తి' },
  { en: 'Ramagiri', te: 'రామగిరి' },
];

// 0.5 acres up to 10.0 acres in 0.5 steps
export const LAND_ACRE_OPTIONS: number[] = Array.from({ length: 20 }, (_, i) => (i + 1) * 0.5);
