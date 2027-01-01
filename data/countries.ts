export type Continent =
  | "Europe"
  | "Asia"
  | "North America"
  | "South America"
  | "Middle East & Africa"
  | "Oceania"
  | "Antarctica";

export interface CountryDefinition {
  code: string;
  name: string;
  flag: string;
  continent: Continent;
  /** Mainland center [lng, lat] for smooth camera focus animation */
  coordinates: [number, number];
}

export const CONTINENTS: readonly Continent[] = [
  "Europe",
  "Asia",
  "North America",
  "South America",
  "Middle East & Africa",
  "Oceania",
  "Antarctica",
];

export const COUNTRIES: readonly CountryDefinition[] = [
  {
    "code": "AFG",
    "name": "Afghanistan",
    "flag": "🇦🇫",
    "continent": "Asia",
    "coordinates": [
      67.77,
      34.83
    ]
  },
  {
    "code": "ALB",
    "name": "Albania",
    "flag": "🇦🇱",
    "continent": "Europe",
    "coordinates": [
      20.12,
      41.28
    ]
  },
  {
    "code": "DZA",
    "name": "Algeria",
    "flag": "🇩🇿",
    "continent": "Middle East & Africa",
    "coordinates": [
      3.02,
      29.67
    ]
  },
  {
    "code": "AGO",
    "name": "Angola",
    "flag": "🇦🇴",
    "continent": "Middle East & Africa",
    "coordinates": [
      17.38,
      -10.94
    ]
  },
  {
    "code": "ATA",
    "name": "Antarctica",
    "flag": "🇦🇶",
    "continent": "Antarctica",
    "coordinates": [
      -48.35,
      -79.35
    ]
  },
  {
    "code": "ARG",
    "name": "Argentina",
    "flag": "🇦🇷",
    "continent": "South America",
    "coordinates": [
      -65.09,
      -37.02
    ]
  },
  {
    "code": "ARM",
    "name": "Armenia",
    "flag": "🇦🇲",
    "continent": "Asia",
    "coordinates": [
      45.31,
      39.95
    ]
  },
  {
    "code": "AUS",
    "name": "Australia",
    "flag": "🇦🇺",
    "continent": "Oceania",
    "coordinates": [
      133.25,
      -23.8
    ]
  },
  {
    "code": "AUT",
    "name": "Austria",
    "flag": "🇦🇹",
    "continent": "Europe",
    "coordinates": [
      13.48,
      47.64
    ]
  },
  {
    "code": "AZE",
    "name": "Azerbaijan",
    "flag": "🇦🇿",
    "continent": "Asia",
    "coordinates": [
      47.41,
      40.37
    ]
  },
  {
    "code": "BHS",
    "name": "Bahamas",
    "flag": "🇧🇸",
    "continent": "North America",
    "coordinates": [
      -77.95,
      24.53
    ]
  },
  {
    "code": "BHR",
    "name": "Bahrain",
    "flag": "🇧🇭",
    "continent": "Middle East & Africa",
    "coordinates": [
      50.55,
      26.05
    ]
  },
  {
    "code": "BGD",
    "name": "Bangladesh",
    "flag": "🇧🇩",
    "continent": "Asia",
    "coordinates": [
      90.61,
      23.4
    ]
  },
  {
    "code": "BLR",
    "name": "Belarus",
    "flag": "🇧🇾",
    "continent": "Europe",
    "coordinates": [
      28.3,
      53.35
    ]
  },
  {
    "code": "BEL",
    "name": "Belgium",
    "flag": "🇧🇪",
    "continent": "Europe",
    "coordinates": [
      4.43,
      50.72
    ]
  },
  {
    "code": "BLZ",
    "name": "Belize",
    "flag": "🇧🇿",
    "continent": "North America",
    "coordinates": [
      -88.63,
      17.42
    ]
  },
  {
    "code": "BEN",
    "name": "Benin",
    "flag": "🇧🇯",
    "continent": "Middle East & Africa",
    "coordinates": [
      2.33,
      9.81
    ]
  },
  {
    "code": "BTN",
    "name": "Bhutan",
    "flag": "🇧🇹",
    "continent": "Asia",
    "coordinates": [
      90.62,
      27.47
    ]
  },
  {
    "code": "BOL",
    "name": "Bolivia",
    "flag": "🇧🇴",
    "continent": "South America",
    "coordinates": [
      -64.13,
      -16.34
    ]
  },
  {
    "code": "BIH",
    "name": "Bosnia & Herzegovina",
    "flag": "🇧🇦",
    "continent": "Europe",
    "coordinates": [
      17.92,
      44.19
    ]
  },
  {
    "code": "BWA",
    "name": "Botswana",
    "flag": "🇧🇼",
    "continent": "Middle East & Africa",
    "coordinates": [
      24.47,
      -22.48
    ]
  },
  {
    "code": "BRA",
    "name": "Brazil",
    "flag": "🇧🇷",
    "continent": "South America",
    "coordinates": [
      -56.93,
      -9.66
    ]
  },
  {
    "code": "BRN",
    "name": "Brunei",
    "flag": "🇧🇳",
    "continent": "Asia",
    "coordinates": [
      115,
      4.74
    ]
  },
  {
    "code": "BGR",
    "name": "Bulgaria",
    "flag": "🇧🇬",
    "continent": "Europe",
    "coordinates": [
      24.69,
      42.89
    ]
  },
  {
    "code": "BFA",
    "name": "Burkina Faso",
    "flag": "🇧🇫",
    "continent": "Middle East & Africa",
    "coordinates": [
      -1.92,
      12.11
    ]
  },
  {
    "code": "BDI",
    "name": "Burundi",
    "flag": "🇧🇮",
    "continent": "Middle East & Africa",
    "coordinates": [
      30.04,
      -3.23
    ]
  },
  {
    "code": "KHM",
    "name": "Cambodia",
    "flag": "🇰🇭",
    "continent": "Asia",
    "coordinates": [
      104.9,
      12.64
    ]
  },
  {
    "code": "CMR",
    "name": "Cameroon",
    "flag": "🇨🇲",
    "continent": "Middle East & Africa",
    "coordinates": [
      13.17,
      6.91
    ]
  },
  {
    "code": "CAN",
    "name": "Canada",
    "flag": "🇨🇦",
    "continent": "North America",
    "coordinates": [
      -91.07,
      56.45
    ]
  },
  {
    "code": "CAF",
    "name": "Central African Republic",
    "flag": "🇨🇫",
    "continent": "Middle East & Africa",
    "coordinates": [
      20.7,
      6.29
    ]
  },
  {
    "code": "TCD",
    "name": "Chad",
    "flag": "🇹🇩",
    "continent": "Middle East & Africa",
    "coordinates": [
      18,
      13
    ]
  },
  {
    "code": "CHL",
    "name": "Chile",
    "flag": "🇨🇱",
    "continent": "South America",
    "coordinates": [
      -71.45,
      -38.12
    ]
  },
  {
    "code": "CHN",
    "name": "China",
    "flag": "🇨🇳",
    "continent": "Asia",
    "coordinates": [
      105.67,
      37.31
    ]
  },
  {
    "code": "COL",
    "name": "Colombia",
    "flag": "🇨🇴",
    "continent": "South America",
    "coordinates": [
      -72.65,
      4.49
    ]
  },
  {
    "code": "COG",
    "name": "Congo",
    "flag": "🇨🇬",
    "continent": "Middle East & Africa",
    "coordinates": [
      14.93,
      -0.92
    ]
  },
  {
    "code": "CRI",
    "name": "Costa Rica",
    "flag": "🇨🇷",
    "continent": "North America",
    "coordinates": [
      -84.16,
      9.82
    ]
  },
  {
    "code": "CIV",
    "name": "Côte d'Ivoire",
    "flag": "🇨🇮",
    "continent": "Middle East & Africa",
    "coordinates": [
      -6.35,
      7.94
    ]
  },
  {
    "code": "HRV",
    "name": "Croatia",
    "flag": "🇭🇷",
    "continent": "Europe",
    "coordinates": [
      16.43,
      44.85
    ]
  },
  {
    "code": "CUB",
    "name": "Cuba",
    "flag": "🇨🇺",
    "continent": "North America",
    "coordinates": [
      -79.73,
      21.72
    ]
  },
  {
    "code": "CYP",
    "name": "Cyprus",
    "flag": "🇨🇾",
    "continent": "Europe",
    "coordinates": [
      33.24,
      35.02
    ]
  },
  {
    "code": "CZE",
    "name": "Czechia",
    "flag": "🇨🇿",
    "continent": "Europe",
    "coordinates": [
      15.85,
      49.78
    ]
  },
  {
    "code": "DNK",
    "name": "Denmark",
    "flag": "🇩🇰",
    "continent": "Europe",
    "coordinates": [
      9.62,
      56.28
    ]
  },
  {
    "code": "DJI",
    "name": "Djibouti",
    "flag": "🇩🇯",
    "continent": "Middle East & Africa",
    "coordinates": [
      42.52,
      11.8
    ]
  },
  {
    "code": "DOM",
    "name": "Dominican Republic",
    "flag": "🇩🇴",
    "continent": "North America",
    "coordinates": [
      -70.49,
      18.73
    ]
  },
  {
    "code": "COD",
    "name": "DR Congo",
    "flag": "🇨🇩",
    "continent": "Middle East & Africa",
    "coordinates": [
      23.13,
      -3.81
    ]
  },
  {
    "code": "ECU",
    "name": "Ecuador",
    "flag": "🇪🇨",
    "continent": "South America",
    "coordinates": [
      -78.7,
      -1.64
    ]
  },
  {
    "code": "EGY",
    "name": "Egypt",
    "flag": "🇪🇬",
    "continent": "Middle East & Africa",
    "coordinates": [
      31.7,
      28.18
    ]
  },
  {
    "code": "SLV",
    "name": "El Salvador",
    "flag": "🇸🇻",
    "continent": "North America",
    "coordinates": [
      -88.92,
      13.85
    ]
  },
  {
    "code": "GNQ",
    "name": "Equatorial Guinea",
    "flag": "🇬🇶",
    "continent": "Middle East & Africa",
    "coordinates": [
      10.07,
      1.59
    ]
  },
  {
    "code": "ERI",
    "name": "Eritrea",
    "flag": "🇪🇷",
    "continent": "Middle East & Africa",
    "coordinates": [
      39.59,
      14.71
    ]
  },
  {
    "code": "EST",
    "name": "Estonia",
    "flag": "🇪🇪",
    "continent": "Europe",
    "coordinates": [
      26.14,
      58.7
    ]
  },
  {
    "code": "SWZ",
    "name": "Eswatini",
    "flag": "🇸🇿",
    "continent": "Middle East & Africa",
    "coordinates": [
      31.44,
      -26.42
    ]
  },
  {
    "code": "ETH",
    "name": "Ethiopia",
    "flag": "🇪🇹",
    "continent": "Middle East & Africa",
    "coordinates": [
      39.21,
      8.98
    ]
  },
  {
    "code": "FLK",
    "name": "Falkland Islands",
    "flag": "🇫🇰",
    "continent": "South America",
    "coordinates": [
      -59.59,
      -51.73
    ]
  },
  {
    "code": "FJI",
    "name": "Fiji",
    "flag": "🇫🇯",
    "continent": "Oceania",
    "coordinates": [
      178.02,
      -17.74
    ]
  },
  {
    "code": "FIN",
    "name": "Finland",
    "flag": "🇫🇮",
    "continent": "Europe",
    "coordinates": [
      25.89,
      65.23
    ]
  },
  {
    "code": "FRA",
    "name": "France",
    "flag": "🇫🇷",
    "continent": "Europe",
    "coordinates": [
      3.3,
      47
    ]
  },
  {
    "code": "ATF",
    "name": "French Southern Lands",
    "flag": "🇹🇫",
    "continent": "Antarctica",
    "coordinates": [
      69.46,
      -49.12
    ]
  },
  {
    "code": "GAB",
    "name": "Gabon",
    "flag": "🇬🇦",
    "continent": "Middle East & Africa",
    "coordinates": [
      11.89,
      -0.34
    ]
  },
  {
    "code": "GMB",
    "name": "Gambia",
    "flag": "🇬🇲",
    "continent": "Middle East & Africa",
    "coordinates": [
      -15.29,
      13.5
    ]
  },
  {
    "code": "GEO",
    "name": "Georgia",
    "flag": "🇬🇪",
    "continent": "Asia",
    "coordinates": [
      43.36,
      42.26
    ]
  },
  {
    "code": "DEU",
    "name": "Germany",
    "flag": "🇩🇪",
    "continent": "Europe",
    "coordinates": [
      10.69,
      51.04
    ]
  },
  {
    "code": "GHA",
    "name": "Ghana",
    "flag": "🇬🇭",
    "continent": "Middle East & Africa",
    "coordinates": [
      -0.97,
      8.29
    ]
  },
  {
    "code": "GRC",
    "name": "Greece",
    "flag": "🇬🇷",
    "continent": "Europe",
    "coordinates": [
      23.14,
      39.8
    ]
  },
  {
    "code": "GRL",
    "name": "Greenland",
    "flag": "🇬🇱",
    "continent": "North America",
    "coordinates": [
      -41.03,
      74.15
    ]
  },
  {
    "code": "GTM",
    "name": "Guatemala",
    "flag": "🇬🇹",
    "continent": "North America",
    "coordinates": [
      -90.27,
      15.53
    ]
  },
  {
    "code": "GIN",
    "name": "Guinea",
    "flag": "🇬🇳",
    "continent": "Middle East & Africa",
    "coordinates": [
      -10.98,
      10.42
    ]
  },
  {
    "code": "GNB",
    "name": "Guinea-Bissau",
    "flag": "🇬🇼",
    "continent": "Middle East & Africa",
    "coordinates": [
      -15.21,
      11.98
    ]
  },
  {
    "code": "GUY",
    "name": "Guyana",
    "flag": "🇬🇾",
    "continent": "South America",
    "coordinates": [
      -58.9,
      4.48
    ]
  },
  {
    "code": "HTI",
    "name": "Haiti",
    "flag": "🇭🇹",
    "continent": "North America",
    "coordinates": [
      -72.7,
      18.84
    ]
  },
  {
    "code": "HND",
    "name": "Honduras",
    "flag": "🇭🇳",
    "continent": "North America",
    "coordinates": [
      -86.31,
      14.75
    ]
  },
  {
    "code": "HUN",
    "name": "Hungary",
    "flag": "🇭🇺",
    "continent": "Europe",
    "coordinates": [
      19.23,
      47.42
    ]
  },
  {
    "code": "ISL",
    "name": "Iceland",
    "flag": "🇮🇸",
    "continent": "Europe",
    "coordinates": [
      -19.27,
      65.28
    ]
  },
  {
    "code": "IND",
    "name": "India",
    "flag": "🇮🇳",
    "continent": "Asia",
    "coordinates": [
      83.59,
      23.97
    ]
  },
  {
    "code": "IDN",
    "name": "Indonesia",
    "flag": "🇮🇩",
    "continent": "Asia",
    "coordinates": [
      101.31,
      0.09
    ]
  },
  {
    "code": "IRN",
    "name": "Iran",
    "flag": "🇮🇷",
    "continent": "Middle East & Africa",
    "coordinates": [
      53.23,
      33.35
    ]
  },
  {
    "code": "IRQ",
    "name": "Iraq",
    "flag": "🇮🇶",
    "continent": "Middle East & Africa",
    "coordinates": [
      44.4,
      33.44
    ]
  },
  {
    "code": "IRL",
    "name": "Ireland",
    "flag": "🇮🇪",
    "continent": "Europe",
    "coordinates": [
      -7.72,
      53.53
    ]
  },
  {
    "code": "ISR",
    "name": "Israel",
    "flag": "🇮🇱",
    "continent": "Middle East & Africa",
    "coordinates": [
      35.11,
      32
    ]
  },
  {
    "code": "ITA",
    "name": "Italy",
    "flag": "🇮🇹",
    "continent": "Europe",
    "coordinates": [
      12.63,
      43.09
    ]
  },
  {
    "code": "JAM",
    "name": "Jamaica",
    "flag": "🇯🇲",
    "continent": "North America",
    "coordinates": [
      -77.35,
      18.19
    ]
  },
  {
    "code": "JPN",
    "name": "Japan",
    "flag": "🇯🇵",
    "continent": "Asia",
    "coordinates": [
      136,
      35.72
    ]
  },
  {
    "code": "JOR",
    "name": "Jordan",
    "flag": "🇯🇴",
    "continent": "Middle East & Africa",
    "coordinates": [
      36.65,
      31.13
    ]
  },
  {
    "code": "KAZ",
    "name": "Kazakhstan",
    "flag": "🇰🇿",
    "continent": "Asia",
    "coordinates": [
      65.25,
      47.26
    ]
  },
  {
    "code": "KEN",
    "name": "Kenya",
    "flag": "🇰🇪",
    "continent": "Middle East & Africa",
    "coordinates": [
      37.82,
      1.11
    ]
  },
  {
    "code": "KOS",
    "name": "Kosovo",
    "flag": "🇽🇰",
    "continent": "Europe",
    "coordinates": [
      20.96,
      42.55
    ]
  },
  {
    "code": "KWT",
    "name": "Kuwait",
    "flag": "🇰🇼",
    "continent": "Middle East & Africa",
    "coordinates": [
      47.74,
      29.34
    ]
  },
  {
    "code": "KGZ",
    "name": "Kyrgyzstan",
    "flag": "🇰🇬",
    "continent": "Asia",
    "coordinates": [
      73.98,
      41.36
    ]
  },
  {
    "code": "LAO",
    "name": "Laos",
    "flag": "🇱🇦",
    "continent": "Asia",
    "coordinates": [
      103.69,
      18.28
    ]
  },
  {
    "code": "LVA",
    "name": "Latvia",
    "flag": "🇱🇻",
    "continent": "Europe",
    "coordinates": [
      24.94,
      56.86
    ]
  },
  {
    "code": "LBN",
    "name": "Lebanon",
    "flag": "🇱🇧",
    "continent": "Middle East & Africa",
    "coordinates": [
      35.85,
      33.8
    ]
  },
  {
    "code": "LSO",
    "name": "Lesotho",
    "flag": "🇱🇸",
    "continent": "Middle East & Africa",
    "coordinates": [
      28.37,
      -29.58
    ]
  },
  {
    "code": "LBR",
    "name": "Liberia",
    "flag": "🇱🇷",
    "continent": "Middle East & Africa",
    "coordinates": [
      -9.14,
      6.75
    ]
  },
  {
    "code": "LBY",
    "name": "Libya",
    "flag": "🇱🇾",
    "continent": "Middle East & Africa",
    "coordinates": [
      16.64,
      28.48
    ]
  },
  {
    "code": "LIE",
    "name": "Liechtenstein",
    "flag": "🇱🇮",
    "continent": "Europe",
    "coordinates": [
      9.55,
      47.14
    ]
  },
  {
    "code": "LTU",
    "name": "Lithuania",
    "flag": "🇱🇹",
    "continent": "Europe",
    "coordinates": [
      24.02,
      55.2
    ]
  },
  {
    "code": "LUX",
    "name": "Luxembourg",
    "flag": "🇱🇺",
    "continent": "Europe",
    "coordinates": [
      5.98,
      49.81
    ]
  },
  {
    "code": "MDG",
    "name": "Madagascar",
    "flag": "🇲🇬",
    "continent": "Middle East & Africa",
    "coordinates": [
      46.99,
      -17.97
    ]
  },
  {
    "code": "MWI",
    "name": "Malawi",
    "flag": "🇲🇼",
    "continent": "Middle East & Africa",
    "coordinates": [
      34.06,
      -12.91
    ]
  },
  {
    "code": "MYS",
    "name": "Malaysia",
    "flag": "🇲🇾",
    "continent": "Asia",
    "coordinates": [
      114.77,
      3.68
    ]
  },
  {
    "code": "MLI",
    "name": "Mali",
    "flag": "🇲🇱",
    "continent": "Middle East & Africa",
    "coordinates": [
      -5.8,
      14.08
    ]
  },
  {
    "code": "MLT",
    "name": "Malta",
    "flag": "🇲🇹",
    "continent": "Europe",
    "coordinates": [
      14.47,
      35.88
    ]
  },
  {
    "code": "MRT",
    "name": "Mauritania",
    "flag": "🇲🇷",
    "continent": "Middle East & Africa",
    "coordinates": [
      -12.42,
      18.83
    ]
  },
  {
    "code": "MEX",
    "name": "Mexico",
    "flag": "🇲🇽",
    "continent": "North America",
    "coordinates": [
      -103.13,
      23.87
    ]
  },
  {
    "code": "MDA",
    "name": "Moldova",
    "flag": "🇲🇩",
    "continent": "Europe",
    "coordinates": [
      28.47,
      47.05
    ]
  },
  {
    "code": "MCO",
    "name": "Monaco",
    "flag": "🇲🇨",
    "continent": "Europe",
    "coordinates": [
      7.41,
      43.75
    ]
  },
  {
    "code": "MNG",
    "name": "Mongolia",
    "flag": "🇲🇳",
    "continent": "Asia",
    "coordinates": [
      104.59,
      47.2
    ]
  },
  {
    "code": "MNE",
    "name": "Montenegro",
    "flag": "🇲🇪",
    "continent": "Europe",
    "coordinates": [
      19.45,
      42.74
    ]
  },
  {
    "code": "MAR",
    "name": "Morocco",
    "flag": "🇲🇦",
    "continent": "Middle East & Africa",
    "coordinates": [
      -9.43,
      28.77
    ]
  },
  {
    "code": "MOZ",
    "name": "Mozambique",
    "flag": "🇲🇿",
    "continent": "Middle East & Africa",
    "coordinates": [
      35,
      -17.72
    ]
  },
  {
    "code": "MMR",
    "name": "Myanmar",
    "flag": "🇲🇲",
    "continent": "Asia",
    "coordinates": [
      97.15,
      20
    ]
  },
  {
    "code": "NAM",
    "name": "Namibia",
    "flag": "🇳🇦",
    "continent": "Middle East & Africa",
    "coordinates": [
      17.93,
      -21.56
    ]
  },
  {
    "code": "NPL",
    "name": "Nepal",
    "flag": "🇳🇵",
    "continent": "Asia",
    "coordinates": [
      84.56,
      28.21
    ]
  },
  {
    "code": "NLD",
    "name": "Netherlands",
    "flag": "🇳🇱",
    "continent": "Europe",
    "coordinates": [
      5.49,
      52.1
    ]
  },
  {
    "code": "NCL",
    "name": "New Caledonia",
    "flag": "🇳🇨",
    "continent": "Oceania",
    "coordinates": [
      165.51,
      -21.18
    ]
  },
  {
    "code": "NZL",
    "name": "New Zealand",
    "flag": "🇳🇿",
    "continent": "Oceania",
    "coordinates": [
      170.98,
      -43.54
    ]
  },
  {
    "code": "NIC",
    "name": "Nicaragua",
    "flag": "🇳🇮",
    "continent": "North America",
    "coordinates": [
      -84.98,
      13.08
    ]
  },
  {
    "code": "NER",
    "name": "Niger",
    "flag": "🇳🇪",
    "continent": "Middle East & Africa",
    "coordinates": [
      8.74,
      15.48
    ]
  },
  {
    "code": "NGA",
    "name": "Nigeria",
    "flag": "🇳🇬",
    "continent": "Middle East & Africa",
    "coordinates": [
      8.35,
      9.73
    ]
  },
  {
    "code": "PRK",
    "name": "North Korea",
    "flag": "🇰🇵",
    "continent": "Asia",
    "coordinates": [
      127.4,
      39.94
    ]
  },
  {
    "code": "MKD",
    "name": "North Macedonia",
    "flag": "🇲🇰",
    "continent": "Europe",
    "coordinates": [
      21.63,
      41.68
    ]
  },
  {
    "code": "CYN",
    "name": "Northern Cyprus",
    "flag": "🇨🇾",
    "continent": "Europe",
    "coordinates": [
      33.43,
      35.18
    ]
  },
  {
    "code": "NOR",
    "name": "Norway",
    "flag": "🇳🇴",
    "continent": "Europe",
    "coordinates": [
      18.09,
      66.23
    ]
  },
  {
    "code": "OMN",
    "name": "Oman",
    "flag": "🇴🇲",
    "continent": "Middle East & Africa",
    "coordinates": [
      56.57,
      20.86
    ]
  },
  {
    "code": "PAK",
    "name": "Pakistan",
    "flag": "🇵🇰",
    "continent": "Asia",
    "coordinates": [
      69.44,
      30.79
    ]
  },
  {
    "code": "PSE",
    "name": "Palestine",
    "flag": "🇵🇸",
    "continent": "Middle East & Africa",
    "coordinates": [
      35.24,
      31.81
    ]
  },
  {
    "code": "PAN",
    "name": "Panama",
    "flag": "🇵🇦",
    "continent": "North America",
    "coordinates": [
      -80.32,
      8.5
    ]
  },
  {
    "code": "PNG",
    "name": "Papua New Guinea",
    "flag": "🇵🇬",
    "continent": "Oceania",
    "coordinates": [
      146.21,
      -7.77
    ]
  },
  {
    "code": "PRY",
    "name": "Paraguay",
    "flag": "🇵🇾",
    "continent": "South America",
    "coordinates": [
      -57.57,
      -23.3
    ]
  },
  {
    "code": "PER",
    "name": "Peru",
    "flag": "🇵🇪",
    "continent": "South America",
    "coordinates": [
      -74.08,
      -7.75
    ]
  },
  {
    "code": "PHL",
    "name": "Philippines",
    "flag": "🇵🇭",
    "continent": "Asia",
    "coordinates": [
      121.82,
      15.37
    ]
  },
  {
    "code": "POL",
    "name": "Poland",
    "flag": "🇵🇱",
    "continent": "Europe",
    "coordinates": [
      19.48,
      51.74
    ]
  },
  {
    "code": "PRT",
    "name": "Portugal",
    "flag": "🇵🇹",
    "continent": "Europe",
    "coordinates": [
      -8.04,
      39.76
    ]
  },
  {
    "code": "PRI",
    "name": "Puerto Rico",
    "flag": "🇵🇷",
    "continent": "North America",
    "coordinates": [
      -66.43,
      18.28
    ]
  },
  {
    "code": "QAT",
    "name": "Qatar",
    "flag": "🇶🇦",
    "continent": "Middle East & Africa",
    "coordinates": [
      51.15,
      25.26
    ]
  },
  {
    "code": "ROU",
    "name": "Romania",
    "flag": "🇷🇴",
    "continent": "Europe",
    "coordinates": [
      25.19,
      45.86
    ]
  },
  {
    "code": "RUS",
    "name": "Russia",
    "flag": "🇷🇺",
    "continent": "Europe",
    "coordinates": [
      90.87,
      59.1
    ]
  },
  {
    "code": "RWA",
    "name": "Rwanda",
    "flag": "🇷🇼",
    "continent": "Middle East & Africa",
    "coordinates": [
      29.93,
      -2.01
    ]
  },
  {
    "code": "SAU",
    "name": "Saudi Arabia",
    "flag": "🇸🇦",
    "continent": "Middle East & Africa",
    "coordinates": [
      43.59,
      24.04
    ]
  },
  {
    "code": "SEN",
    "name": "Senegal",
    "flag": "🇸🇳",
    "continent": "Middle East & Africa",
    "coordinates": [
      -14.59,
      13.88
    ]
  },
  {
    "code": "SRB",
    "name": "Serbia",
    "flag": "🇷🇸",
    "continent": "Europe",
    "coordinates": [
      20.86,
      43.89
    ]
  },
  {
    "code": "SLE",
    "name": "Sierra Leone",
    "flag": "🇸🇱",
    "continent": "Middle East & Africa",
    "coordinates": [
      -11.7,
      8.6
    ]
  },
  {
    "code": "SGP",
    "name": "Singapore",
    "flag": "🇸🇬",
    "continent": "Asia",
    "coordinates": [
      103.87,
      1.37
    ]
  },
  {
    "code": "SVK",
    "name": "Slovakia",
    "flag": "🇸🇰",
    "continent": "Europe",
    "coordinates": [
      19.35,
      48.76
    ]
  },
  {
    "code": "SVN",
    "name": "Slovenia",
    "flag": "🇸🇮",
    "continent": "Europe",
    "coordinates": [
      15,
      46.11
    ]
  },
  {
    "code": "SLB",
    "name": "Solomon Islands",
    "flag": "🇸🇧",
    "continent": "Oceania",
    "coordinates": [
      159.13,
      -7.9
    ]
  },
  {
    "code": "SOM",
    "name": "Somalia",
    "flag": "🇸🇴",
    "continent": "Middle East & Africa",
    "coordinates": [
      46.9,
      6.55
    ]
  },
  {
    "code": "SOL",
    "name": "Somaliland",
    "flag": "🇸🇴",
    "continent": "Middle East & Africa",
    "coordinates": [
      46.35,
      10.47
    ]
  },
  {
    "code": "ZAF",
    "name": "South Africa",
    "flag": "🇿🇦",
    "continent": "Middle East & Africa",
    "coordinates": [
      24.72,
      -28.6
    ]
  },
  {
    "code": "KOR",
    "name": "South Korea",
    "flag": "🇰🇷",
    "continent": "Asia",
    "coordinates": [
      127.47,
      36.72
    ]
  },
  {
    "code": "SSD",
    "name": "South Sudan",
    "flag": "🇸🇸",
    "continent": "Middle East & Africa",
    "coordinates": [
      30.09,
      8.01
    ]
  },
  {
    "code": "ESP",
    "name": "Spain",
    "flag": "🇪🇸",
    "continent": "Europe",
    "coordinates": [
      -4.45,
      40.18
    ]
  },
  {
    "code": "LKA",
    "name": "Sri Lanka",
    "flag": "🇱🇰",
    "continent": "Asia",
    "coordinates": [
      80.86,
      7.63
    ]
  },
  {
    "code": "SDN",
    "name": "Sudan",
    "flag": "🇸🇩",
    "continent": "Middle East & Africa",
    "coordinates": [
      29.34,
      12.81
    ]
  },
  {
    "code": "SUR",
    "name": "Suriname",
    "flag": "🇸🇷",
    "continent": "South America",
    "coordinates": [
      -55.87,
      3.7
    ]
  },
  {
    "code": "SWE",
    "name": "Sweden",
    "flag": "🇸🇪",
    "continent": "Europe",
    "coordinates": [
      16.56,
      62.74
    ]
  },
  {
    "code": "CHE",
    "name": "Switzerland",
    "flag": "🇨🇭",
    "continent": "Europe",
    "coordinates": [
      8.31,
      46.8
    ]
  },
  {
    "code": "SYR",
    "name": "Syria",
    "flag": "🇸🇾",
    "continent": "Middle East & Africa",
    "coordinates": [
      37.95,
      35.15
    ]
  },
  {
    "code": "TWN",
    "name": "Taiwan",
    "flag": "🇹🇼",
    "continent": "Asia",
    "coordinates": [
      121.11,
      23.86
    ]
  },
  {
    "code": "TJK",
    "name": "Tajikistan",
    "flag": "🇹🇯",
    "continent": "Asia",
    "coordinates": [
      70.79,
      38.51
    ]
  },
  {
    "code": "TZA",
    "name": "Tanzania",
    "flag": "🇹🇿",
    "continent": "Middle East & Africa",
    "coordinates": [
      34.31,
      -6.54
    ]
  },
  {
    "code": "THA",
    "name": "Thailand",
    "flag": "🇹🇭",
    "continent": "Asia",
    "coordinates": [
      100.66,
      13.18
    ]
  },
  {
    "code": "TLS",
    "name": "Timor-Leste",
    "flag": "🇹🇱",
    "continent": "Asia",
    "coordinates": [
      125.91,
      -8.75
    ]
  },
  {
    "code": "TGO",
    "name": "Togo",
    "flag": "🇹🇬",
    "continent": "Middle East & Africa",
    "coordinates": [
      0.87,
      8.88
    ]
  },
  {
    "code": "TTO",
    "name": "Trinidad and Tobago",
    "flag": "🇹🇹",
    "continent": "North America",
    "coordinates": [
      -61.46,
      10.48
    ]
  },
  {
    "code": "TUN",
    "name": "Tunisia",
    "flag": "🇹🇳",
    "continent": "Middle East & Africa",
    "coordinates": [
      9.84,
      34.02
    ]
  },
  {
    "code": "TUR",
    "name": "Türkiye",
    "flag": "🇹🇷",
    "continent": "Europe",
    "coordinates": [
      36.9,
      38.38
    ]
  },
  {
    "code": "TKM",
    "name": "Turkmenistan",
    "flag": "🇹🇲",
    "continent": "Asia",
    "coordinates": [
      58.46,
      39.33
    ]
  },
  {
    "code": "UGA",
    "name": "Uganda",
    "flag": "🇺🇬",
    "continent": "Middle East & Africa",
    "coordinates": [
      31.95,
      1.34
    ]
  },
  {
    "code": "UKR",
    "name": "Ukraine",
    "flag": "🇺🇦",
    "continent": "Europe",
    "coordinates": [
      30.45,
      48.69
    ]
  },
  {
    "code": "ARE",
    "name": "United Arab Emirates",
    "flag": "🇦🇪",
    "continent": "Middle East & Africa",
    "coordinates": [
      54.24,
      24.2
    ]
  },
  {
    "code": "GBR",
    "name": "United Kingdom",
    "flag": "🇬🇧",
    "continent": "Europe",
    "coordinates": [
      -3.08,
      53.9
    ]
  },
  {
    "code": "USA",
    "name": "United States",
    "flag": "🇺🇸",
    "continent": "North America",
    "coordinates": [
      -90.36,
      38.27
    ]
  },
  {
    "code": "URY",
    "name": "Uruguay",
    "flag": "🇺🇾",
    "continent": "South America",
    "coordinates": [
      -56.14,
      -32.7
    ]
  },
  {
    "code": "UZB",
    "name": "Uzbekistan",
    "flag": "🇺🇿",
    "continent": "Asia",
    "coordinates": [
      65.29,
      41.15
    ]
  },
  {
    "code": "VUT",
    "name": "Vanuatu",
    "flag": "🇻🇺",
    "continent": "Oceania",
    "coordinates": [
      166.89,
      -15.38
    ]
  },
  {
    "code": "VEN",
    "name": "Venezuela",
    "flag": "🇻🇪",
    "continent": "South America",
    "coordinates": [
      -66.85,
      7.21
    ]
  },
  {
    "code": "VNM",
    "name": "Vietnam",
    "flag": "🇻🇳",
    "continent": "Asia",
    "coordinates": [
      105.94,
      16.71
    ]
  },
  {
    "code": "ESH",
    "name": "Western Sahara",
    "flag": "🇪🇭",
    "continent": "Middle East & Africa",
    "coordinates": [
      -12.03,
      24.78
    ]
  },
  {
    "code": "YEM",
    "name": "Yemen",
    "flag": "🇾🇪",
    "continent": "Middle East & Africa",
    "coordinates": [
      46.47,
      15.51
    ]
  },
  {
    "code": "ZMB",
    "name": "Zambia",
    "flag": "🇿🇲",
    "continent": "Middle East & Africa",
    "coordinates": [
      27.98,
      -12.83
    ]
  },
  {
    "code": "ZWE",
    "name": "Zimbabwe",
    "flag": "🇿🇼",
    "continent": "Middle East & Africa",
    "coordinates": [
      29.66,
      -18.87
    ]
  }
];

export const COUNTRIES_BY_CODE: Readonly<Record<string, CountryDefinition>> =
  Object.fromEntries(COUNTRIES.map((country) => [country.code, country]));

/**
 * By two-letter code, which the flag spells out. Two regions borrow the flag of
 * another country, so they are left out here.
 */
const COUNTRIES_BY_ISO2 = new Map(
  COUNTRIES.filter(({ code }) => code !== "CYN" && code !== "SOL").map((country) => [
    Array.from(country.flag, (symbol) =>
      String.fromCharCode((symbol.codePointAt(0) ?? 0) - 0x1f1e6 + 65),
    ).join(""),
    country,
  ]),
);

export function getCountryByIso2(code: string): CountryDefinition | undefined {
  return COUNTRIES_BY_ISO2.get(code.trim().toUpperCase());
}

const ENGLISH_NAMES = new Map(COUNTRIES.map(({ code, name }) => [code, name]));

/** The browser's names that a shorter one took the place of. */
const LONG_NAMES = new Map<string, string>();

/** So a search finds a country by its English name too, and by its long one. */
export const otherNames = (code: string) =>
  `${ENGLISH_NAMES.get(code) ?? ""} ${LONG_NAMES.get(code) ?? ""}`;

/** Two the browser has no name for, and one that fits nowhere written out. */
const UNLISTED_NAMES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  CAF: { ru: "ЦАР", uk: "ЦАР", bg: "ЦАР" },
  CYN: {
    de: "Nordzypern", es: "Chipre del Norte", pt: "Chipre do Norte", fr: "Chypre du Nord",
    ru: "Северный Кипр", tr: "Kuzey Kıbrıs", zh: "北塞浦路斯", ja: "北キプロス", ko: "북키프로스",
    it: "Cipro del Nord", nl: "Noord-Cyprus", pl: "Cypr Północny", uk: "Північний Кіпр",
    ro: "Ciprul de Nord", cs: "Severní Kypr", hu: "Észak-Ciprus", el: "Βόρεια Κύπρος",
    sv: "Nordcypern", az: "Şimali Kipr", ar: "شمال قبرص", fa: "قبرس شمالی", ur: "شمالی قبرص",
    hi: "उत्तरी साइप्रस", bn: "উত্তর সাইপ্রাস", th: "ไซปรัสเหนือ", vi: "Bắc Síp",
    id: "Siprus Utara", ms: "Cyprus Utara", fil: "Hilagang Cyprus",
  },
  SOL: {
    es: "Somalilandia", pt: "Somalilândia", ru: "Сомалиленд", zh: "索马里兰",
    ja: "ソマリランド", ko: "소말릴란드", uk: "Сомаліленд", el: "Σομαλιλάνδη",
    az: "Somalilend", ar: "أرض الصومال", fa: "سومالی‌لند", ur: "صومالی لینڈ", hi: "सोमालीलैंड",
    bn: "সোমালিল্যান্ড", th: "โซมาลีแลนด์",
  },
};

/** The browser knows every country in every language. For the whole visit. */
export function nameCountriesIn(language: string) {
  if (language === "en") return;
  const names = new Intl.DisplayNames(language, {
    type: "region",
    style: "short",
    fallback: "none",
  });
  for (const [code, country] of COUNTRIES_BY_ISO2) {
    try {
      country.name = names.of(code) ?? country.name;
    } catch {
      // Not a region the browser knows: the English name stays.
    }
  }
  for (const [code, unlisted] of Object.entries(UNLISTED_NAMES)) {
    const country = COUNTRIES_BY_CODE[code];
    const name = unlisted[language];
    if (!country || !name) continue;
    LONG_NAMES.set(code, country.name);
    country.name = name;
  }
}

export function getCountryByCode(code: string): CountryDefinition | undefined {
  return COUNTRIES_BY_CODE[code.trim().toUpperCase()];
}
