/**
 * Verified bilingual fact tables (Indian States, World Capitals, Elements,
 * Inventions, Instruments, Animals, Space, and History) used to expand
 * the KBC non-repeating question bank cleanly.
 */

const INDIA_STATES = [
  ['Andhra Pradesh', 'आंध्र प्रदेश', 'Amaravati', 'अमरावती'],
  ['Arunachal Pradesh', 'अरुणाचल प्रदेश', 'Itanagar', 'ईटानगर'],
  ['Assam', 'असम', 'Dispur', 'दिसपुर'],
  ['Bihar', 'बिहार', 'Patna', 'पटना'],
  ['Chhattisgarh', 'छत्तीसगढ़', 'Raipur', 'रायपुर'],
  ['Goa', 'गोवा', 'Panaji', 'पणजी'],
  ['Gujarat', 'गुजरात', 'Gandhinagar', 'गांधीनगर'],
  ['Haryana', 'हरियाणा', 'Chandigarh', 'चंडीगढ़'],
  ['Himachal Pradesh', 'हिमाचल प्रदेश', 'Shimla', 'शिमला'],
  ['Jharkhand', 'झारखंड', 'Ranchi', 'रांची'],
  ['Karnataka', 'कर्नाटक', 'Bengaluru', 'बेंगलुरु'],
  ['Kerala', 'केरल', 'Thiruvananthapuram', 'तिरुवनंतपुरम'],
  ['Madhya Pradesh', 'मध्य प्रदेश', 'Bhopal', 'भोपाल'],
  ['Maharashtra', 'महाराष्ट्र', 'Mumbai', 'मुंबई'],
  ['Manipur', 'मणिपुर', 'Imphal', 'इंफाल'],
  ['Meghalaya', 'मेघालय', 'Shillong', 'शिलांग'],
  ['Mizoram', 'मिज़ोरम', 'Aizawl', 'आइज़ोल'],
  ['Nagaland', 'नागालैंड', 'Kohima', 'कोहिमा'],
  ['Odisha', 'ओडिशा', 'Bhubaneswar', 'भुवनेश्वर'],
  ['Punjab', 'पंजाब', 'Chandigarh', 'चंडीगढ़'],
  ['Rajasthan', 'राजस्थान', 'Jaipur', 'जयपुर'],
  ['Sikkim', 'सिक्किम', 'Gangtok', 'गंगटोक'],
  ['Tamil Nadu', 'तमिलनाडु', 'Chennai', 'चेन्नई'],
  ['Telangana', 'तेलंगाना', 'Hyderabad', 'हैदराबाद'],
  ['Tripura', 'त्रिपुरा', 'Agartala', 'अगरतला'],
  ['Uttar Pradesh', 'उत्तर प्रदेश', 'Lucknow', 'लखनऊ'],
  ['Uttarakhand', 'उत्तराखंड', 'Dehradun', 'देहरादून'],
  ['West Bengal', 'पश्चिम बंगाल', 'Kolkata', 'कोलकाता'],
];

const WORLD_CAPITALS = [
  ['Japan', 'जापान', 'Tokyo', 'टोक्यो', 'easy'],
  ['France', 'फ्रांस', 'Paris', 'पेरिस', 'easy'],
  ['United Kingdom', 'यूनाइटेड किंगडम', 'London', 'लंदन', 'easy'],
  ['USA', 'अमेरिका', 'Washington, D.C.', 'वाशिंगटन डी.सी.', 'easy'],
  ['China', 'चीन', 'Beijing', 'बीजिंग', 'easy'],
  ['Russia', 'रूस', 'Moscow', 'मॉस्को', 'easy'],
  ['Nepal', 'नेपाल', 'Kathmandu', 'काठमांडू', 'easy'],
  ['Sri Lanka', 'श्रीलंका', 'Sri Jayawardenepura Kotte', 'श्री जयवर्धनेपुरा कोट्टे', 'hard'],
  ['Bangladesh', 'बांग्लादेश', 'Dhaka', 'ढाका', 'easy'],
  ['Bhutan', 'भूटान', 'Thimphu', 'थिम्फू', 'medium'],
  ['Australia', 'ऑस्ट्रेलिया', 'Canberra', 'कैनबरा', 'medium'],
  ['Canada', 'कनाडा', 'Ottawa', 'ओटावा', 'medium'],
  ['Brazil', 'ब्राज़ील', 'Brasilia', 'ब्रासीलिया', 'medium'],
  ['Germany', 'जर्मनी', 'Berlin', 'बर्लिन', 'easy'],
  ['Italy', 'इटली', 'Rome', 'रोम', 'easy'],
  ['Egypt', 'मिस्र', 'Cairo', 'काहिरा', 'medium'],
  ['South Korea', 'दक्षिण कोरिया', 'Seoul', 'सियोल', 'medium'],
  ['Thailand', 'थाईलैंड', 'Bangkok', 'बैंकॉक', 'medium'],
  ['Singapore', 'सिंगापुर', 'Singapore', 'सिंगापुर', 'easy'],
  ['UAE', 'संयुक्त अरब अमीरात', 'Abu Dhabi', 'अबू धाबी', 'medium'],
  ['Saudi Arabia', 'सऊदी अरब', 'Riyadh', 'रियाद', 'medium'],
  ['Spain', 'स्पेन', 'Madrid', 'मैड्रिड', 'medium'],
  ['Switzerland', 'स्विट्ज़रलैंड', 'Bern', 'बर्न', 'hard'],
  ['Turkey', 'तुर्की', 'Ankara', 'अंकारा', 'hard'],
  ['Argentina', 'अर्जेंटीना', 'Buenos Aires', 'ब्यूनस आयर्स', 'hard'],
  ['Kenya', 'केन्या', 'Nairobi', 'नैरोबी', 'hard'],
  ['Norway', 'नॉर्वे', 'Oslo', 'ओस्लो', 'hard'],
  ['Sweden', 'स्वीडन', 'Stockholm', 'स्टॉकहोम', 'hard'],
  ['Greece', 'यूनान', 'Athens', 'एथेंस', 'medium'],
  ['Mexico', 'मेक्सिको', 'Mexico City', 'मेक्सिको सिटी', 'easy'],
  ['Indonesia', 'इंडोनेशिया', 'Jakarta', 'जकार्ता', 'medium'],
  ['Vietnam', 'वियतनाम', 'Hanoi', 'हनोई', 'hard'],
  ['New Zealand', 'न्यूज़ीलैंड', 'Wellington', 'वेलिंगटन', 'hard'],
  ['Portugal', 'पुर्तगाल', 'Lisbon', 'लिस्बन', 'hard'],
  ['Netherlands', 'नीदरलैंड्स', 'Amsterdam', 'एम्स्टर्डम', 'medium'],
  ['Belgium', 'बेल्जियम', 'Brussels', 'ब्रुसेल्स', 'hard'],
  ['Poland', 'पोलैंड', 'Warsaw', 'वारसॉ', 'expert'],
  ['Austria', 'ऑस्ट्रिया', 'Vienna', 'वियना', 'expert'],
  ['Finland', 'फ़िनलैंड', 'Helsinki', 'हेलसिंकी', 'expert'],
  ['Peru', 'पेरू', 'Lima', 'लीमा', 'expert'],
];

const ELEMENTS = [
  ['Hydrogen', 'हाइड्रोजन', 'H', 1, 'medium'],
  ['Helium', 'हीलियम', 'He', 2, 'medium'],
  ['Carbon', 'कार्बन', 'C', 6, 'medium'],
  ['Nitrogen', 'नाइट्रोजन', 'N', 7, 'medium'],
  ['Oxygen', 'ऑक्सीजन', 'O', 8, 'easy'],
  ['Sodium', 'सोडियम', 'Na', 11, 'hard'],
  ['Magnesium', 'मैग्नीशियम', 'Mg', 12, 'hard'],
  ['Aluminium', 'एल्युमीनियम', 'Al', 13, 'medium'],
  ['Silicon', 'सिलिकॉन', 'Si', 14, 'hard'],
  ['Phosphorus', 'फॉस्फोरस', 'P', 15, 'hard'],
  ['Sulfur', 'सल्फर', 'S', 16, 'hard'],
  ['Chlorine', 'क्लोरीन', 'Cl', 17, 'hard'],
  ['Potassium', 'पोटैशियम', 'K', 19, 'hard'],
  ['Calcium', 'कैल्शियम', 'Ca', 20, 'medium'],
  ['Iron', 'लोहा (Iron)', 'Fe', 26, 'hard'],
  ['Copper', 'तांबा (Copper)', 'Cu', 29, 'hard'],
  ['Zinc', 'जस्ता (Zinc)', 'Zn', 30, 'hard'],
  ['Silver', 'चांदी (Silver)', 'Ag', 47, 'expert'],
  ['Tin', 'टिन (Tin)', 'Sn', 50, 'expert'],
  ['Iodine', 'आयोडीन', 'I', 53, 'hard'],
  ['Gold', 'सोना (Gold)', 'Au', 79, 'hard'],
  ['Mercury', 'पारा (Mercury)', 'Hg', 80, 'expert'],
  ['Lead', 'सीसा (Lead)', 'Pb', 82, 'expert'],
  ['Uranium', 'यूरेनियम', 'U', 92, 'expert'],
];

const INVENTIONS = [
  ['Telephone', 'टेलीफोन', 'Alexander Graham Bell', 'अलेक्जेंडर ग्राहम बेल', 'easy'],
  ['Light Bulb', 'बिजली का बल्ब', 'Thomas Alva Edison', 'थॉमस अल्वा एडिसन', 'easy'],
  ['Airplane', 'हवाई जहाज़', 'Wright Brothers', 'राइट ब्रदर्स', 'easy'],
  ['Computer', 'कंप्यूटर', 'Charles Babbage', 'चार्ल्स बैबेज', 'easy'],
  ['Radio', 'रेडियो', 'Guglielmo Marconi', 'गुग्लिएल्मो मार्कोनी', 'medium'],
  ['Television', 'टेलीविजन', 'John Logie Baird', 'जॉन लोगी बेयर्ड', 'medium'],
  ['Steam Engine', 'भाप का इंजन', 'James Watt', 'जेम्स वाट', 'medium'],
  ['Printing Press', 'प्रिंटिंग प्रेस', 'Johannes Gutenberg', 'जोहान्स गुटेनबर्ग', 'hard'],
  ['Penicillin', 'पेनिसिलिन', 'Alexander Fleming', 'अलेक्जेंडर फ्लेमिंग', 'hard'],
  ['X-Rays', 'एक्स-रे', 'Wilhelm Röntgen', 'विल्हेम रॉन्टगन', 'hard'],
  ['Fountain Pen', 'फाउंटेन पेन', 'Lewis Waterman', 'लुईस वाटरमैन', 'expert'],
  ['Dynamite', 'डायनामाइट', 'Alfred Nobel', 'अल्फ्रेड नोबेल', 'hard'],
  ['World Wide Web', 'वर्ल्ड वाइड वेब (WWW)', 'Tim Berners-Lee', 'टिम बर्नर्स-ली', 'hard'],
  ['Gravity Theory', 'गुरुत्वाकर्षण का नियम', 'Isaac Newton', 'आइजैक न्यूटन', 'easy'],
  ['Theory of Relativity', 'सापेक्षता का सिद्धांत', 'Albert Einstein', 'अल्बर्ट आइंस्टीन', 'hard'],
  ['Smallpox Vaccine', 'चेचक का टीका', 'Edward Jenner', 'एडवर्ड जेनर', 'expert'],
  ['Thermometer', 'थर्मामीटर', 'Galileo Galilei', 'गैलीलियो गैलीली', 'hard'],
  ['Telescope', 'दूरबीन (Telescope)', 'Hans Lippershey', 'हैंस लिपरशे', 'expert'],
];

const INSTRUMENTS = [
  ['Temperature', 'तापमान', 'Thermometer', 'थर्मामीटर', 'easy'],
  ['Atmospheric Pressure', 'वायुदाब', 'Barometer', 'बैरोमीटर', 'hard'],
  ['Earthquake Waves', 'भूकंप की तीव्रता', 'Seismograph', 'सीस्मोग्राफ', 'medium'],
  ['Wind Speed', 'हवा की गति', 'Anemometer', 'एनीमोमीटर', 'hard'],
  ['Humidity in Air', 'हवा की नमी', 'Hygrometer', 'हाइग्रोमीटर', 'expert'],
  ['Purity of Milk', 'दूध की शुद्धता', 'Lactometer', 'लैक्टोमीटर', 'hard'],
  ['Heartbeat', 'दिल की धड़कन', 'Stethoscope', 'स्टेथोस्कोप', 'easy'],
  ['Blood Pressure', 'रक्तचाप (Blood Pressure)', 'Sphygmomanometer', 'स्फिग्मोमैनोमीटर', 'expert'],
  ['Electric Current', 'विद्युत धारा', 'Ammeter', 'एमीटर', 'hard'],
  ['Distance Travelled by Vehicle', 'वाहन द्वारा तय दूरी', 'Odometer', 'ओडोमीटर', 'medium'],
  ['Speed of a Vehicle', 'वाहन की गति', 'Speedometer', 'स्पीडोमीटर', 'easy'],
  ['Tiny Cells & Microbes', 'सूक्ष्म जीव और कोशिकाएं', 'Microscope', 'माइक्रोस्कोप', 'easy'],
  ['Distant Stars & Planets', 'दूर के तारे और ग्रह', 'Telescope', 'टेलीस्कोप', 'easy'],
];

const ANIMAL_FACTS = [
  ['Lion', 'शेर', 'Cub', 'शावक (Cub)', 'Den', 'मांद (Den)', 'Pride', 'प्राइड (Pride)', 'easy'],
  ['Dog', 'कुत्ता', 'Puppy', 'पिल्ला (Puppy)', 'Kennel', 'केनेल (Kennel)', 'Pack', 'पैक (Pack)', 'easy'],
  ['Cat', 'बिल्ली', 'Kitten', 'बिल्ली का बच्चा (Kitten)', 'Cattery', 'कैटरी', 'Clowder', 'क्लाउडर', 'medium'],
  ['Cow', 'गाय', 'Calf', 'बछड़ा (Calf)', 'Shed', 'गोशाला (Shed)', 'Herd', 'झुंड (Herd)', 'easy'],
  ['Horse', 'घोड़ा', 'Foal', 'बछेड़ा (Foal)', 'Stable', 'अस्तबल (Stable)', 'Herd', 'झुंड (Herd)', 'medium'],
  ['Sheep', 'भेड़', 'Lamb', 'मेमना (Lamb)', 'Pen', 'बाड़ा (Pen)', 'Flock', 'रेवड़ (Flock)', 'easy'],
  ['Frog', 'मेंढक', 'Tadpole', 'टैडपोल (Tadpole)', 'Pond', 'तालाब (Pond)', 'Army', 'आर्मी (Army)', 'easy'],
  ['Duck', 'बत्तख', 'Duckling', 'बत्तख का बच्चा (Duckling)', 'Pond', 'तालाब (Pond)', 'Paddle', 'पैडल', 'easy'],
  ['Bear', 'भालू', 'Cub', 'शावक (Cub)', 'Cave', 'गुफा (Cave)', 'Sleuth', 'स्लूथ', 'hard'],
  ['Deer', 'हिरण', 'Fawn', 'हिरण का बच्चा (Fawn)', 'Forest', 'जंगल', 'Herd', 'झुंड', 'medium'],
  ['Elephant', 'हाथी', 'Calf', 'हाथी का बच्चा (Calf)', 'Forest', 'जंगल', 'Parade', 'परेड (Parade)', 'medium'],
  ['Wolf', 'भेड़िया', 'Pup', 'पिल्ला (Pup)', 'Den', 'मांद', 'Pack', 'पैक (Pack)', 'medium'],
  ['Kangaroo', 'कंगारू', 'Joey', 'जोई (Joey)', 'Grassland', 'घास का मैदान', 'Mob', 'मॉब (Mob)', 'hard'],
  ['Owl', 'उल्लू', 'Owlet', 'उल्लू का बच्चा (Owlet)', 'Hollow Tree', 'पेड़ का खोखला', 'Parliament', 'पार्लियामेंट', 'expert'],
  ['Bee', 'मधुमक्खी', 'Larva', 'लार्वा', 'Hive', 'छत्ता (Hive)', 'Swarm', 'झुंड (Swarm)', 'easy'],
];

const PLANETS = [
  ['Mercury', 'बुध', 1, 0, 'smallest planet closest to the Sun', 'सूर्य के सबसे नज़दीक और सबसे छोटा ग्रह', 'medium'],
  ['Venus', 'शुक्र', 2, 0, 'hottest planet and Morning Star', 'सबसे गर्म ग्रह और भोर का तारा', 'easy'],
  ['Earth', 'पृथ्वी', 3, 1, 'Blue Planet with life and liquid water', 'जीवन और पानी वाला नीला ग्रह', 'easy'],
  ['Mars', 'मंगल', 4, 2, 'Red Planet with Olympus Mons', 'लाल ग्रह जहाँ ओलंपस मॉन्स पर्वत है', 'easy'],
  ['Jupiter', 'बृहस्पति', 5, 95, 'largest planet with the Great Red Spot', 'सबसे बड़ा ग्रह जिस पर विशाल लाल धब्बा है', 'medium'],
  ['Saturn', 'शनि', 6, 146, 'ringed planet made of gas and icy rings', 'बर्फीले छल्लों वाला प्रसिद्ध ग्रह', 'easy'],
  ['Uranus', 'अरुण (Uranus)', 7, 28, 'ice giant that rotates on its side', 'अपनी धुरी पर लेटा हुआ बर्फीला ग्रह', 'hard'],
  ['Neptune', 'वरुण (Neptune)', 8, 16, 'farthest windy blue ice giant', 'सूर्य से सबसे दूर तेज़ हवाओं वाला नीला ग्रह', 'medium'],
];

const pickDistractors = (pool, correctItem, keyFn, count = 3) => {
  const unique = [];
  const seen = new Set([keyFn(correctItem)]);
  // Deterministic rotation so options are diverse without random flakiness
  for (const item of pool) {
    const k = keyFn(item);
    if (!seen.has(k)) {
      seen.add(k);
      unique.push(item);
      if (unique.length === count) break;
    }
  }
  return unique;
};

function rotateSlice(arr, startIdx) {
  return [...arr.slice(startIdx), ...arr.slice(0, startIdx)];
}

function buildFactQuestions() {
  const list = [];
  let seq = 1;

  // 1. Indian States <-> Capitals (56 questions)
  INDIA_STATES.forEach((st, idx) => {
    const [stateEn, stateHi, capEn, capHi] = st;
    const pool = rotateSlice(INDIA_STATES, (idx + 3) % INDIA_STATES.length);
    const dCaps = pickDistractors(pool, st, (x) => x[2], 3);
    const pos = idx % 4;
    const optsEn = dCaps.map((x) => x[2]);
    const optsHi = dCaps.map((x) => x[3]);
    optsEn.splice(pos, 0, capEn);
    optsHi.splice(pos, 0, capHi);

    list.push({
      id: `f_st_${seq++}`,
      category: 'gk',
      difficulty: idx < 12 ? 'easy' : 'medium',
      question: `What is the capital of the Indian state ${stateEn}?`,
      questionHi: `भारतीय राज्य ${stateHi} की राजधानी क्या है?`,
      questionHinglish: `Bharatiya rajya ${stateEn} ki rajdhani kya hai?`,
      options: optsEn,
      optionsHi: optsHi,
      correctIndex: pos,
      funFact: `${capEn} is the capital of ${stateEn}.`,
      funFactHi: `${capHi}, ${stateHi} राज्य की राजधानी है।`,
    });

    const dStates = pickDistractors(rotateSlice(INDIA_STATES, (idx + 7) % INDIA_STATES.length), st, (x) => x[0], 3);
    const pos2 = (idx + 2) % 4;
    const sOptsEn = dStates.map((x) => x[0]);
    const sOptsHi = dStates.map((x) => x[1]);
    sOptsEn.splice(pos2, 0, stateEn);
    sOptsHi.splice(pos2, 0, stateHi);

    list.push({
      id: `f_cap_${seq++}`,
      category: 'gk',
      difficulty: idx < 10 ? 'medium' : 'hard',
      question: `${capEn} is the capital of which Indian state?`,
      questionHi: `${capHi} भारत के किस राज्य की राजधानी है?`,
      questionHinglish: `${capEn} Bharat ke kis rajya ki rajdhani hai?`,
      options: sOptsEn,
      optionsHi: sOptsHi,
      correctIndex: pos2,
      funFact: `${capEn} serves as the administrative capital of ${stateEn}.`,
      funFactHi: `${capHi}, ${stateHi} की प्रशासनिक राजधानी है।`,
    });
  });

  // 2. World Countries <-> Capitals (80 questions)
  WORLD_CAPITALS.forEach((wc, idx) => {
    const [cEn, cHi, capEn, capHi, diff] = wc;
    const dCaps = pickDistractors(rotateSlice(WORLD_CAPITALS, (idx + 5) % WORLD_CAPITALS.length), wc, (x) => x[2], 3);
    const pos = idx % 4;
    const optsEn = dCaps.map((x) => x[2]);
    const optsHi = dCaps.map((x) => x[3]);
    optsEn.splice(pos, 0, capEn);
    optsHi.splice(pos, 0, capHi);

    list.push({
      id: `f_wc_${seq++}`,
      category: 'gk',
      difficulty: diff,
      question: `What is the capital city of ${cEn}?`,
      questionHi: `${cHi} देश की राजधानी क्या है?`,
      questionHinglish: `${cEn} desh ki rajdhani kya hai?`,
      options: optsEn,
      optionsHi: optsHi,
      correctIndex: pos,
      funFact: `${capEn} is the capital of ${cEn}.`,
      funFactHi: `${capHi}, ${cHi} की राजधानी है।`,
    });

    const dCountries = pickDistractors(rotateSlice(WORLD_CAPITALS, (idx + 9) % WORLD_CAPITALS.length), wc, (x) => x[0], 3);
    const pos2 = (idx + 1) % 4;
    const cOptsEn = dCountries.map((x) => x[0]);
    const cOptsHi = dCountries.map((x) => x[1]);
    cOptsEn.splice(pos2, 0, cEn);
    cOptsHi.splice(pos2, 0, cHi);

    list.push({
      id: `f_wcc_${seq++}`,
      category: 'gk',
      difficulty: diff === 'easy' ? 'medium' : diff,
      question: `${capEn} is the capital city of which country?`,
      questionHi: `${capHi} किस देश की राजधानी है?`,
      questionHinglish: `${capEn} kis desh ki rajdhani hai?`,
      options: cOptsEn,
      optionsHi: cOptsHi,
      correctIndex: pos2,
      funFact: `${capEn} is the capital city of ${cEn}.`,
      funFactHi: `${capHi}, ${cHi} देश की राजधानी है।`,
    });
  });

  // 3. Elements -> Symbol & Atomic Number (48 questions)
  ELEMENTS.forEach((el, idx) => {
    const [nameEn, nameHi, sym, atomicNo, diff] = el;
    const dSym = pickDistractors(rotateSlice(ELEMENTS, (idx + 3) % ELEMENTS.length), el, (x) => x[2], 3);
    const pos = idx % 4;
    const optsEn = dSym.map((x) => x[2]);
    optsEn.splice(pos, 0, sym);

    list.push({
      id: `f_el_${seq++}`,
      category: 'space',
      difficulty: diff,
      question: `What is the chemical symbol for the element ${nameEn}?`,
      questionHi: `रासायनिक तत्व ${nameHi} का प्रतीक चिह्न (Symbol) क्या है?`,
      questionHinglish: `Chemical element ${nameEn} ka symbol kya hai?`,
      options: optsEn,
      optionsHi: [...optsEn],
      correctIndex: pos,
      funFact: `${nameEn} has chemical symbol "${sym}" and atomic number ${atomicNo}.`,
      funFactHi: `${nameHi} का रासायनिक चिह्न "${sym}" और परमाणु क्रमांक ${atomicNo} है।`,
    });

    const dName = pickDistractors(rotateSlice(ELEMENTS, (idx + 6) % ELEMENTS.length), el, (x) => x[0], 3);
    const pos2 = (idx + 2) % 4;
    const nOptsEn = dName.map((x) => x[0]);
    const nOptsHi = dName.map((x) => x[1]);
    nOptsEn.splice(pos2, 0, nameEn);
    nOptsHi.splice(pos2, 0, nameHi);

    list.push({
      id: `f_at_${seq++}`,
      category: 'space',
      difficulty: diff === 'easy' ? 'medium' : 'expert',
      question: `Which element has atomic number ${atomicNo} on the periodic table?`,
      questionHi: `आवर्त सारणी (Periodic Table) में परमाणु क्रमांक ${atomicNo} किस तत्व का है?`,
      questionHinglish: `Periodic table mein atomic number ${atomicNo} kis element ka hai?`,
      options: nOptsEn,
      optionsHi: nOptsHi,
      correctIndex: pos2,
      funFact: `Atomic number ${atomicNo} belongs to ${nameEn} (${sym}).`,
      funFactHi: `परमाणु क्रमांक ${atomicNo} तत्व ${nameHi} (${sym}) का है।`,
    });
  });

  // 4. Inventions & Discoveries (18 questions)
  INVENTIONS.forEach((inv, idx) => {
    const [thingEn, thingHi, personEn, personHi, diff] = inv;
    const dPers = pickDistractors(rotateSlice(INVENTIONS, (idx + 4) % INVENTIONS.length), inv, (x) => x[2], 3);
    const pos = idx % 4;
    const optsEn = dPers.map((x) => x[2]);
    const optsHi = dPers.map((x) => x[3]);
    optsEn.splice(pos, 0, personEn);
    optsHi.splice(pos, 0, personHi);

    list.push({
      id: `f_inv_${seq++}`,
      category: 'gk',
      difficulty: diff,
      question: `Who is credited with inventing or discovering the ${thingEn}?`,
      questionHi: `${thingHi} के आविष्कार या खोज का श्रेय किसे दिया जाता है?`,
      questionHinglish: `${thingEn} ke aavishkar ya khoj ka shreya kise diya jaata hai?`,
      options: optsEn,
      optionsHi: optsHi,
      correctIndex: pos,
      funFact: `${personEn} is famous for the ${thingEn}.`,
      funFactHi: `${personHi} को ${thingHi} के लिए जाना जाता है।`,
    });
  });

  // 5. Measuring Instruments (13 questions)
  INSTRUMENTS.forEach((ins, idx) => {
    const [whatEn, whatHi, toolEn, toolHi, diff] = ins;
    const dTools = pickDistractors(rotateSlice(INSTRUMENTS, (idx + 3) % INSTRUMENTS.length), ins, (x) => x[2], 3);
    const pos = idx % 4;
    const optsEn = dTools.map((x) => x[2]);
    const optsHi = dTools.map((x) => x[3]);
    optsEn.splice(pos, 0, toolEn);
    optsHi.splice(pos, 0, toolHi);

    list.push({
      id: `f_ins_${seq++}`,
      category: 'space',
      difficulty: diff,
      question: `Which scientific instrument is used to measure or observe ${whatEn}?`,
      questionHi: `${whatHi} को मापने या देखने के लिए किस वैज्ञानिक उपकरण का उपयोग किया जाता है?`,
      questionHinglish: `${whatEn} ko maapne ya dekhne ke liye kis instrument ka upyog hota hai?`,
      options: optsEn,
      optionsHi: optsHi,
      correctIndex: pos,
      funFact: `A ${toolEn} is specially designed for ${whatEn}.`,
      funFactHi: `${toolHi} का उपयोग ${whatHi} के लिए किया जाता है।`,
    });
  });

  // 6. Animals: Young Ones + Habitats (30 questions)
  ANIMAL_FACTS.forEach((an, idx) => {
    const [anEn, anHi, babyEn, babyHi, homeEn, homeHi, groupEn, groupHi, diff] = an;
    const dBabies = pickDistractors(rotateSlice(ANIMAL_FACTS, (idx + 2) % ANIMAL_FACTS.length), an, (x) => x[2], 3);
    const pos = idx % 4;
    const bEn = dBabies.map((x) => x[2]);
    const bHi = dBabies.map((x) => x[3]);
    bEn.splice(pos, 0, babyEn);
    bHi.splice(pos, 0, babyHi);

    list.push({
      id: `f_anb_${seq++}`,
      category: 'animals',
      difficulty: diff,
      question: `What is a baby ${anEn} called?`,
      questionHi: `${anHi} के बच्चे को अंग्रेजी में क्या कहा जाता है?`,
      questionHinglish: `Baby ${anEn} ko kya kaha jaata hai?`,
      options: bEn,
      optionsHi: bHi,
      correctIndex: pos,
      funFact: `A young ${anEn} is called a ${babyEn}, and a group is called a ${groupEn}.`,
      funFactHi: `${anHi} के बच्चे को ${babyHi} और समूह को ${groupHi} कहते हैं।`,
    });

    const dHomes = pickDistractors(rotateSlice(ANIMAL_FACTS, (idx + 4) % ANIMAL_FACTS.length), an, (x) => x[4], 3);
    const pos2 = (idx + 1) % 4;
    const hEn = dHomes.map((x) => x[4]);
    const hHi = dHomes.map((x) => x[5]);
    hEn.splice(pos2, 0, homeEn);
    hHi.splice(pos2, 0, homeHi);

    list.push({
      id: `f_anh_${seq++}`,
      category: 'animals',
      difficulty: diff === 'easy' ? 'easy' : 'medium',
      question: `Where does a ${anEn} commonly live (its home/shelter)?`,
      questionHi: `${anHi} का निवास स्थान (घर) क्या कहलाता है?`,
      questionHinglish: `${anEn} ke rehne ki jagah ko kya kehte hain?`,
      options: hEn,
      optionsHi: hHi,
      correctIndex: pos2,
      funFact: `A ${anEn}'s shelter is called a ${homeEn}.`,
      funFactHi: `${anHi} के रहने की जगह को ${homeHi} कहा जाता है।`,
    });
  });

  // 7. Planets Order & Characteristics (16 questions)
  PLANETS.forEach((pl, idx) => {
    const [pEn, pHi, order, moons, descEn, descHi, diff] = pl;
    const dPlanets = pickDistractors(rotateSlice(PLANETS, (idx + 2) % PLANETS.length), pl, (x) => x[0], 3);
    const pos = idx % 4;
    const optsEn = dPlanets.map((x) => x[0]);
    const optsHi = dPlanets.map((x) => x[1]);
    optsEn.splice(pos, 0, pEn);
    optsHi.splice(pos, 0, pHi);

    list.push({
      id: `f_pl_${seq++}`,
      category: 'space',
      difficulty: diff,
      question: `Which planet is #${order} in order from the Sun and is the ${descEn}?`,
      questionHi: `सूर्य से क्रम में #${order} स्थान पर कौन सा ग्रह है जो ${descHi} है?`,
      questionHinglish: `Surya se number ${order} par kaun sa grah hai jo ${descEn} hai?`,
      options: optsEn,
      optionsHi: optsHi,
      correctIndex: pos,
      funFact: `${pEn} is planet #${order} from the Sun and has ${moons} known moons.`,
      funFactHi: `${pHi} सूर्य से #${order} ग्रह है और इसके लगभग ${moons} चंद्रमा हैं।`,
    });
  });

  return list;
}

module.exports = {
  buildFactQuestions,
};
