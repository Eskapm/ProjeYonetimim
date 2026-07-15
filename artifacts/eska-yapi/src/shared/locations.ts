// Ülke ve Şehir verileri
export interface Country {
  code: string;
  name: string;
  cities: string[];
}

export const countries: Country[] = [
  {
    code: "TR",
    name: "Türkiye",
    cities: [
      "Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Aksaray", "Amasya", "Ankara", "Antalya", "Ardahan", "Artvin",
      "Aydın", "Balıkesir", "Bartın", "Batman", "Bayburt", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur",
      "Bursa", "Çanakkale", "Çankırı", "Çorum", "Denizli", "Diyarbakır", "Düzce", "Edirne", "Elazığ", "Erzincan",
      "Erzurum", "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkari", "Hatay", "Iğdır", "Isparta", "İstanbul",
      "İzmir", "Kahramanmaraş", "Karabük", "Karaman", "Kars", "Kastamonu", "Kayseri", "Kırıkkale", "Kırklareli", "Kırşehir",
      "Kilis", "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Mardin", "Mersin", "Muğla", "Muş",
      "Nevşehir", "Niğde", "Ordu", "Osmaniye", "Rize", "Sakarya", "Samsun", "Siirt", "Sinop", "Sivas",
      "Şanlıurfa", "Şırnak", "Tekirdağ", "Tokat", "Trabzon", "Tunceli", "Uşak", "Van", "Yalova", "Yozgat", "Zonguldak"
    ]
  },
  {
    code: "DE",
    name: "Almanya",
    cities: ["Berlin", "Hamburg", "Münih", "Köln", "Frankfurt", "Stuttgart", "Düsseldorf", "Dortmund", "Essen", "Leipzig"]
  },
  {
    code: "US",
    name: "Amerika Birleşik Devletleri",
    cities: ["New York", "Los Angeles", "Chicago", "Houston", "Phoenix", "Philadelphia", "San Antonio", "San Diego", "Dallas", "San Jose"]
  },
  {
    code: "GB",
    name: "Birleşik Krallık",
    cities: ["Londra", "Birmingham", "Manchester", "Glasgow", "Liverpool", "Leeds", "Sheffield", "Edinburgh", "Bristol", "Leicester"]
  },
  {
    code: "FR",
    name: "Fransa",
    cities: ["Paris", "Marsilya", "Lyon", "Toulouse", "Nice", "Nantes", "Strasbourg", "Montpellier", "Bordeaux", "Lille"]
  },
  {
    code: "NL",
    name: "Hollanda",
    cities: ["Amsterdam", "Rotterdam", "Lahey", "Utrecht", "Eindhoven", "Tilburg", "Groningen", "Almere", "Breda", "Nijmegen"]
  },
  {
    code: "BE",
    name: "Belçika",
    cities: ["Brüksel", "Antwerp", "Gent", "Charleroi", "Liège", "Brugge", "Namur", "Leuven", "Mons", "Aalst"]
  },
  {
    code: "AT",
    name: "Avusturya",
    cities: ["Viyana", "Graz", "Linz", "Salzburg", "Innsbruck", "Klagenfurt", "Villach", "Wels", "Sankt Pölten", "Dornbirn"]
  },
  {
    code: "CH",
    name: "İsviçre",
    cities: ["Zürih", "Cenevre", "Basel", "Bern", "Lozan", "Winterthur", "Luzern", "St. Gallen", "Lugano", "Biel"]
  },
  {
    code: "IT",
    name: "İtalya",
    cities: ["Roma", "Milano", "Napoli", "Torino", "Palermo", "Cenova", "Bologna", "Floransa", "Bari", "Catania"]
  },
  {
    code: "ES",
    name: "İspanya",
    cities: ["Madrid", "Barselona", "Valencia", "Sevilla", "Zaragoza", "Malaga", "Murcia", "Palma", "Las Palmas", "Bilbao"]
  },
  {
    code: "PT",
    name: "Portekiz",
    cities: ["Lizbon", "Porto", "Vila Nova de Gaia", "Amadora", "Braga", "Setúbal", "Coimbra", "Funchal", "Almada", "Agualva-Cacém"]
  },
  {
    code: "GR",
    name: "Yunanistan",
    cities: ["Atina", "Selanik", "Patras", "Pire", "Larissa", "Heraklion", "Peristeri", "Kallithea", "Acharnes", "Kalamaria"]
  },
  {
    code: "RU",
    name: "Rusya",
    cities: ["Moskova", "St. Petersburg", "Novosibirsk", "Yekaterinburg", "Kazan", "Nizhny Novgorod", "Chelyabinsk", "Samara", "Omsk", "Rostov"]
  },
  {
    code: "AZ",
    name: "Azerbaycan",
    cities: ["Bakü", "Gence", "Sumgayıt", "Mingəçevir", "Şirvan", "Naxçıvan", "Şəki", "Yevlax", "Lənkəran", "Xaçmaz"]
  },
  {
    code: "KZ",
    name: "Kazakistan",
    cities: ["Almatı", "Nur-Sultan", "Şymkent", "Karaganda", "Aktobe", "Taraz", "Pavlodar", "Öskemen", "Semey", "Atyrau"]
  },
  {
    code: "UZ",
    name: "Özbekistan",
    cities: ["Taşkent", "Semerkand", "Namangan", "Andican", "Nukus", "Buhara", "Karşı", "Fergana", "Kokand", "Margilan"]
  },
  {
    code: "TM",
    name: "Türkmenistan",
    cities: ["Aşkabat", "Türkmenabat", "Daşoguz", "Mary", "Balkanabat", "Bayramaly", "Tejen", "Serdar", "Türkmenbaşy", "Abadan"]
  },
  {
    code: "KG",
    name: "Kırgızistan",
    cities: ["Bişkek", "Oş", "Celal-Abad", "Karakol", "Tokmok", "Özgen", "Balıkçı", "Narın", "Talas", "Kara-Balta"]
  },
  {
    code: "AE",
    name: "Birleşik Arap Emirlikleri",
    cities: ["Dubai", "Abu Dabi", "Şarjah", "Al Ain", "Ajman", "Ras el-Hayma", "Fujayra", "Ummu'l-Kayveyn"]
  },
  {
    code: "SA",
    name: "Suudi Arabistan",
    cities: ["Riyad", "Cidde", "Mekke", "Medine", "Dammam", "Taif", "Tabuk", "Buraydah", "Khobar", "Abha"]
  },
  {
    code: "QA",
    name: "Katar",
    cities: ["Doha", "Al Rayyan", "Umm Salal", "Al Wakrah", "Al Khor", "Al Daayen", "Ash Shamal", "Al Shahaniya"]
  },
  {
    code: "EG",
    name: "Mısır",
    cities: ["Kahire", "İskenderiye", "Giza", "Şubra el-Hayma", "Port Said", "Süveyş", "El-Mahalla el-Kubra", "Luksor", "Mansura", "Tanta"]
  },
  {
    code: "LY",
    name: "Libya",
    cities: ["Trablus", "Bingazi", "Misrata", "Tarhuna", "El Hums", "Zliten", "Zaviye", "Acelebiye", "Tobruk", "Sebha"]
  },
  {
    code: "IQ",
    name: "Irak",
    cities: ["Bağdat", "Basra", "Musul", "Erbil", "Kerkük", "Necef", "Süleymaniye", "Nasıriye", "Kerbela", "Amara"]
  },
  {
    code: "SY",
    name: "Suriye",
    cities: ["Şam", "Halep", "Humus", "Lazkiye", "Hama", "Rakka", "Deyrizor", "Haseke", "Tartus", "İdlib"]
  },
  {
    code: "JO",
    name: "Ürdün",
    cities: ["Amman", "Zarka", "İrbid", "Rusayfa", "Karak", "Akabe", "Salt", "Madaba", "Mafraq", "Ajloun"]
  },
  {
    code: "LB",
    name: "Lübnan",
    cities: ["Beyrut", "Trablus", "Sayda", "Sur", "Nabatiye", "Junieh", "Baalbek", "Aley", "Zahle", "Byblos"]
  },
  {
    code: "PL",
    name: "Polonya",
    cities: ["Varşova", "Krakow", "Lodz", "Wroclaw", "Poznan", "Gdansk", "Szczecin", "Bydgoszcz", "Lublin", "Katowice"]
  },
  {
    code: "CZ",
    name: "Çekya",
    cities: ["Prag", "Brno", "Ostrava", "Pilsen", "Liberec", "Olomouc", "České Budějovice", "Hradec Králové", "Ústí nad Labem", "Pardubice"]
  },
  {
    code: "HU",
    name: "Macaristan",
    cities: ["Budapeşte", "Debrecen", "Szeged", "Miskolc", "Pécs", "Győr", "Nyíregyháza", "Kecskemét", "Székesfehérvár", "Szombathely"]
  },
  {
    code: "RO",
    name: "Romanya",
    cities: ["Bükreş", "Cluj-Napoca", "Timișoara", "Iași", "Constanța", "Craiova", "Brașov", "Galați", "Ploiești", "Oradea"]
  },
  {
    code: "BG",
    name: "Bulgaristan",
    cities: ["Sofya", "Plovdiv", "Varna", "Burgas", "Ruse", "Stara Zagora", "Pleven", "Sliven", "Dobriç", "Şumen"]
  },
  {
    code: "RS",
    name: "Sırbistan",
    cities: ["Belgrad", "Novi Sad", "Niş", "Kragujevac", "Subotica", "Zrenjanin", "Pančevo", "Čačak", "Kraljevo", "Smederevo"]
  },
  {
    code: "HR",
    name: "Hırvatistan",
    cities: ["Zagreb", "Split", "Rijeka", "Osijek", "Zadar", "Pula", "Slavonski Brod", "Karlovac", "Varaždin", "Šibenik"]
  },
  {
    code: "SI",
    name: "Slovenya",
    cities: ["Ljubljana", "Maribor", "Celje", "Kranj", "Velenje", "Koper", "Novo Mesto", "Ptuj", "Trbovlje", "Kamnik"]
  },
  {
    code: "BA",
    name: "Bosna Hersek",
    cities: ["Saraybosna", "Banja Luka", "Tuzla", "Zenica", "Mostar", "Bijeljina", "Brčko", "Bihać", "Prijedor", "Trebinje"]
  },
  {
    code: "MK",
    name: "Kuzey Makedonya",
    cities: ["Üsküp", "Bitola", "Kumanovo", "Prilep", "Tetovo", "Ohrid", "Veles", "Ştip", "Kočani", "Gostivar"]
  },
  {
    code: "AL",
    name: "Arnavutluk",
    cities: ["Tiran", "Durrës", "Vlora", "Elbasan", "Shkodra", "Fier", "Korça", "Berat", "Lushnjë", "Kavaja"]
  },
  {
    code: "XK",
    name: "Kosova",
    cities: ["Priştine", "Prizren", "Ferizaj", "Peć", "Mitroviça", "Gjakova", "Gjilan", "Podujeva", "Vushtrri", "Suharekë"]
  },
  {
    code: "ME",
    name: "Karadağ",
    cities: ["Podgorica", "Nikšić", "Pljevlja", "Bijelo Polje", "Herceg Novi", "Berane", "Cetinje", "Budva", "Bar", "Kotor"]
  },
  {
    code: "UA",
    name: "Ukrayna",
    cities: ["Kiev", "Harkiv", "Odesa", "Dnipro", "Donetsk", "Zaporijya", "Lviv", "Kryvyi Rih", "Mykolayiv", "Mariupol"]
  },
  {
    code: "MD",
    name: "Moldova",
    cities: ["Kişinev", "Tiraspol", "Bălți", "Bender", "Rîbnița", "Cahul", "Ungheni", "Soroca", "Orhei", "Dubăsari"]
  },
  {
    code: "BY",
    name: "Belarus",
    cities: ["Minsk", "Gomel", "Mogilev", "Vitebsk", "Grodno", "Brest", "Bobruisk", "Baranovichi", "Borisov", "Pinsk"]
  },
  {
    code: "GE",
    name: "Gürcistan",
    cities: ["Tiflis", "Batum", "Kutaisi", "Rustavi", "Zugdidi", "Gori", "Poti", "Sohumi", "Samtredia", "Senaki"]
  },
  {
    code: "AM",
    name: "Ermenistan",
    cities: ["Erivan", "Gyumri", "Vanadzor", "Vagharshapat", "Hrazdan", "Abovyan", "Kapan", "Armavir", "Artashat", "Gavar"]
  },
  {
    code: "IR",
    name: "İran",
    cities: ["Tahran", "Meşhed", "İsfahan", "Keraç", "Tebriz", "Şiraz", "Ahvaz", "Kum", "Kirmanşah", "Urmiye"]
  },
  {
    code: "PK",
    name: "Pakistan",
    cities: ["Karaçi", "Lahor", "Faysalabad", "Ravalpindi", "Gujranwala", "Peşaver", "Multan", "Haydarabad", "İslamabad", "Quetta"]
  },
  {
    code: "IN",
    name: "Hindistan",
    cities: ["Mumbai", "Delhi", "Bangalore", "Kolkata", "Chennai", "Haydarabad", "Ahmedabad", "Pune", "Surat", "Jaipur"]
  },
  {
    code: "CN",
    name: "Çin",
    cities: ["Pekin", "Şanghay", "Guangzhou", "Shenzhen", "Chengdu", "Tianjin", "Wuhan", "Dongguan", "Chongqing", "Nanjing"]
  },
  {
    code: "JP",
    name: "Japonya",
    cities: ["Tokyo", "Yokohama", "Osaka", "Nagoya", "Sapporo", "Fukuoka", "Kobe", "Kawasaki", "Kyoto", "Saitama"]
  },
  {
    code: "KR",
    name: "Güney Kore",
    cities: ["Seul", "Busan", "Incheon", "Daegu", "Daejeon", "Gwangju", "Suwon", "Ulsan", "Changwon", "Seongnam"]
  },
  {
    code: "AU",
    name: "Avustralya",
    cities: ["Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide", "Gold Coast", "Canberra", "Newcastle", "Wollongong", "Hobart"]
  },
  {
    code: "NZ",
    name: "Yeni Zelanda",
    cities: ["Auckland", "Wellington", "Christchurch", "Hamilton", "Tauranga", "Napier-Hastings", "Dunedin", "Palmerston North", "Nelson", "Rotorua"]
  },
  {
    code: "CA",
    name: "Kanada",
    cities: ["Toronto", "Montreal", "Vancouver", "Calgary", "Edmonton", "Ottawa", "Winnipeg", "Quebec City", "Hamilton", "Kitchener"]
  },
  {
    code: "MX",
    name: "Meksika",
    cities: ["Meksiko City", "Guadalajara", "Monterrey", "Puebla", "Tijuana", "León", "Juárez", "Zapopan", "Mérida", "San Luis Potosí"]
  },
  {
    code: "BR",
    name: "Brezilya",
    cities: ["São Paulo", "Rio de Janeiro", "Brasília", "Salvador", "Fortaleza", "Belo Horizonte", "Manaus", "Curitiba", "Recife", "Porto Alegre"]
  },
  {
    code: "AR",
    name: "Arjantin",
    cities: ["Buenos Aires", "Córdoba", "Rosario", "Mendoza", "San Miguel de Tucumán", "La Plata", "Mar del Plata", "Salta", "Santa Fe", "San Juan"]
  },
  {
    code: "CL",
    name: "Şili",
    cities: ["Santiago", "Valparaíso", "Concepción", "Antofagasta", "Viña del Mar", "Temuco", "Talcahuano", "Rancagua", "Iquique", "Puerto Montt"]
  },
  {
    code: "CO",
    name: "Kolombiya",
    cities: ["Bogota", "Medellín", "Cali", "Barranquilla", "Cartagena", "Cúcuta", "Bucaramanga", "Soledad", "Ibagué", "Soacha"]
  },
  {
    code: "ZA",
    name: "Güney Afrika",
    cities: ["Johannesburg", "Cape Town", "Durban", "Pretoria", "Port Elizabeth", "Bloemfontein", "Nelspruit", "Kimberley", "Polokwane", "Pietermaritzburg"]
  },
  {
    code: "NG",
    name: "Nijerya",
    cities: ["Lagos", "Kano", "İbadan", "Abuja", "Port Harcourt", "Benin City", "Maiduguri", "Zaria", "Aba", "Jos"]
  },
  {
    code: "KE",
    name: "Kenya",
    cities: ["Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Malindi", "Thika", "Kitale", "Garissa", "Naivasha"]
  },
  {
    code: "MA",
    name: "Fas",
    cities: ["Kazablanka", "Rabat", "Fes", "Marakeş", "Tanca", "Meknes", "Agadir", "Oujda", "Kenitra", "Tetouan"]
  },
  {
    code: "TN",
    name: "Tunus",
    cities: ["Tunus", "Sfax", "Sousse", "Kairouan", "Bizerte", "Gabès", "Ariana", "Gafsa", "Monastir", "Ben Arous"]
  },
  {
    code: "DZ",
    name: "Cezayir",
    cities: ["Cezayir", "Oran", "Constantine", "Annaba", "Blida", "Batna", "Djelfa", "Sétif", "Sidi Bel Abbès", "Biskra"]
  }
];

// Ülkeleri alfabetik sırala (Türkiye en üstte)
export const sortedCountries = countries.sort((a, b) => {
  if (a.code === "TR") return -1;
  if (b.code === "TR") return 1;
  return a.name.localeCompare(b.name, "tr");
});

// Ülke adına göre şehirleri getir
export function getCitiesByCountry(countryName: string): string[] {
  const country = countries.find(c => c.name === countryName);
  return country ? country.cities : [];
}

// Ülke koduna göre şehirleri getir
export function getCitiesByCountryCode(code: string): string[] {
  const country = countries.find(c => c.code === code);
  return country ? country.cities : [];
}
