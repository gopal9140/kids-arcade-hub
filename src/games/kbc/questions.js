const { getLadderForRounds } = require('./ladder');
const { buildFactQuestions } = require('./factBank');
const { buildMathQuestions } = require('./mathGenerator');

/**
 * Curated core questions (English + Hindi + Hinglish).
 */
const CURATED_QUESTIONS = [
  {
    id: 'e1',
    category: 'animals',
    difficulty: 'easy',
    question: 'Which animal is known as the "Ship of the Desert"?',
    questionHi: 'किस जानवर को "रेगिस्तान का जहाज़" कहा जाता है?',
    questionHinglish: 'Kis jaanwar ko registan ka jahaaz kaha jaata hai?',
    options: ['Elephant', 'Camel', 'Horse', 'Giraffe'],
    optionsHi: ['हाथी', 'ऊँट', 'घोड़ा', 'जिराफ़'],
    correctIndex: 1,
    funFact: 'Camels store fat in their humps and can drink up to 100 liters of water at once!',
    funFactHi: 'ऊँट अपने कूबड़ में चर्बी जमा रखते हैं और एक बार में 100 लीटर तक पानी पी सकते हैं!',
  },
  {
    id: 'e2',
    category: 'animals',
    difficulty: 'easy',
    question: 'Which bird is the national bird of India?',
    questionHi: 'भारत का राष्ट्रीय पक्षी कौन सा है?',
    questionHinglish: 'Bharat ka rashtriya pakshi kaun sa hai?',
    options: ['Parrot', 'Peacock', 'Sparrow', 'Eagle'],
    optionsHi: ['तोता', 'मोर', 'गौरैया', 'बाज़'],
    correctIndex: 1,
    funFact: 'Male peacocks fan out their colorful tail feathers to dance in the rain.',
    funFactHi: 'नर मोर बारिश में अपने रंग-बिरंगे पंख फैलाकर नाचते हैं।',
  },
  {
    id: 'e3',
    category: 'space',
    difficulty: 'easy',
    question: 'Which planet is known as the "Red Planet"?',
    questionHi: 'किस ग्रह को "लाल ग्रह" कहा जाता है?',
    questionHinglish: 'Kis grah ko laal grah kaha jaata hai?',
    options: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
    optionsHi: ['शुक्र', 'मंगल', 'बृहस्पति', 'शनि'],
    correctIndex: 1,
    funFact: 'Mars looks red because its surface dust contains iron oxide (rust)!',
    funFactHi: 'मंगल ग्रह की मिट्टी में आयरन ऑक्साइड होने के कारण यह लाल दिखता है!',
  },
  {
    id: 'e4',
    category: 'space',
    difficulty: 'easy',
    question: 'How many colors are there in a rainbow?',
    questionHi: 'इंद्रधनुष में कुल कितने रंग होते हैं?',
    questionHinglish: 'Indradhanush mein kul kitne rang hote hain?',
    options: ['5', '6', '7', '9'],
    optionsHi: ['5', '6', '7', '9'],
    correctIndex: 2,
    funFact: 'The seven colors are Violet, Indigo, Blue, Green, Yellow, Orange, and Red.',
    funFactHi: 'इंद्रधनुष में बैंगनी, जामुनी, नीला, हरा, पीला, नारंगी और लाल रंग होते हैं।',
  },
  {
    id: 'e5',
    category: 'gk',
    difficulty: 'easy',
    question: 'What is the capital city of India?',
    questionHi: 'भारत की राजधानी क्या है?',
    questionHinglish: 'Bharat ki rajdhani kya hai?',
    options: ['Mumbai', 'New Delhi', 'Kolkata', 'Jaipur'],
    optionsHi: ['मुंबई', 'नई दिल्ली', 'कोलकाता', 'जयपुर'],
    correctIndex: 1,
    funFact: 'New Delhi became the capital of India in 1931.',
    funFactHi: 'नई दिल्ली 1931 में भारत की राजधानी बनी थी।',
  },
  {
    id: 'e6',
    category: 'gk',
    difficulty: 'easy',
    question: 'Which festival is known as the "Festival of Lights"?',
    questionHi: 'किस त्योहार को "रोशनी का त्योहार" कहा जाता है?',
    questionHinglish: 'Kis tyohaar ko roshni ka tyohaar kaha jaata hai?',
    options: ['Holi', 'Diwali', 'Pongal', 'Baisakhi'],
    optionsHi: ['होली', 'दिवाली', 'पोंगल', 'बैसाखी'],
    correctIndex: 1,
    funFact: 'On Diwali, homes are decorated with diyas, rangoli, and bright lamps.',
    funFactHi: 'दिवाली पर घरों को दीयों और रंगोली से सजाया जाता है।',
  },
  {
    id: 'e7',
    category: 'animals',
    difficulty: 'easy',
    question: 'How many legs does an octopus have?',
    questionHi: 'ऑक्टोपस के कितने पैर (भुजाएँ) होते हैं?',
    questionHinglish: 'Octopus ke kitne pair yaani bhujayein hoti hain?',
    options: ['6', '8', '10', '12'],
    optionsHi: ['6', '8', '10', '12'],
    correctIndex: 1,
    funFact: 'Octopuses also have three hearts and blue blood!',
    funFactHi: 'ऑक्टोपस के तीन दिल होते हैं और उसका खून नीला होता है!',
  },
  {
    id: 'e8',
    category: 'gk',
    difficulty: 'easy',
    question: 'How many spokes are in the Ashoka Chakra on the Indian national flag?',
    questionHi: 'भारतीय राष्ट्रीय ध्वज के अशोक चक्र में कितनी तीलियाँ होती हैं?',
    questionHinglish: 'Bharatiya rashtriya dhwaj ke Ashoka Chakra mein kitni teeliyan hoti hain?',
    options: ['12', '18', '24', '32'],
    optionsHi: ['12', '18', '24', '32'],
    correctIndex: 2,
    funFact: 'The 24 spokes stand for the 24 hours of the day and continuous progress.',
    funFactHi: '24 तीलियाँ दिन के 24 घंटों और निरंतर प्रगति का प्रतीक हैं।',
  },
  {
    id: 'e9',
    category: 'animals',
    difficulty: 'easy',
    question: 'Which is the fastest land animal in the world?',
    questionHi: 'ज़मीन पर दौड़ने वाला दुनिया का सबसे तेज़ जानवर कौन है?',
    questionHinglish: 'Zameen par daudne wala duniya ka sabse tez jaanwar kaun hai?',
    options: ['Lion', 'Tiger', 'Cheetah', 'Leopard'],
    optionsHi: ['शेर', 'बाघ', 'चीता', 'तेंदुआ'],
    correctIndex: 2,
    funFact: 'A cheetah can sprint at over 100 km/h in short bursts!',
    funFactHi: 'चीता 100 किलोमीटर प्रति घंटे से भी ज़्यादा तेज़ दौड़ सकता है!',
  },
  {
    id: 'e10',
    category: 'gk',
    difficulty: 'easy',
    question: 'How many players play on the field for one cricket team?',
    questionHi: 'क्रिकेट की एक टीम में मैदान पर कितने खिलाड़ी खेलते हैं?',
    questionHinglish: 'Cricket ki ek team mein maidaan par kitne khiladi khelte hain?',
    options: ['9', '10', '11', '12'],
    optionsHi: ['9', '10', '11', '12'],
    correctIndex: 2,
    funFact: 'Each cricket team has 11 active players, just like football!',
    funFactHi: 'फ़ुटबॉल की तरह क्रिकेट की एक टीम में भी 11 खिलाड़ी होते हैं।',
  },
  {
    id: 'm1',
    category: 'space',
    difficulty: 'medium',
    question: 'What was the name of India’s 2023 mission that landed near the Moon’s south pole?',
    questionHi: '2023 में चंद्रमा के दक्षिणी ध्रुव के पास उतरने वाले भारत के मिशन का नाम क्या था?',
    questionHinglish: '2023 mein chandrama ke dakshini dhruv ke paas utarne wale Bharat ke mission ka naam kya tha?',
    options: ['Mangalyaan', 'Chandrayaan-3', 'Aditya-L1', 'Gaganyaan'],
    optionsHi: ['मंगलयान', 'चंद्रयान-3', 'आदित्य-एल1', 'गगनयान'],
    correctIndex: 1,
    funFact: 'India became the first country in the world to land near the Moon’s south pole!',
    funFactHi: 'भारत चंद्रमा के दक्षिणी ध्रुव पर सफलतापूर्वक उतरने वाला दुनिया का पहला देश बना!',
  },
  {
    id: 'm2',
    category: 'gk',
    difficulty: 'medium',
    question: 'Who is famously known as the "Missile Man of India"?',
    questionHi: 'भारत के "मिसाइल मैन" के नाम से किसे जाना जाता है?',
    questionHinglish: 'Bharat ke Missile Man ke naam se kise jaana jaata hai?',
    options: ['C.V. Raman', 'Dr. A.P.J. Abdul Kalam', 'Vikram Sarabhai', 'Homi Bhabha'],
    optionsHi: ['सी.वी. रमन', 'डॉ. ए.पी.जे. अब्दुल कलाम', 'विक्रम साराभाई', 'होमी भाभा'],
    correctIndex: 1,
    funFact: 'Dr. Kalam also served as the 11th President of India and loved teaching students.',
    funFactHi: 'डॉ. कलाम भारत के 11वें राष्ट्रपति थे और बच्चों को पढ़ाना बहुत पसंद करते थे।',
  },
  {
    id: 'm3',
    category: 'animals',
    difficulty: 'medium',
    question: 'Which is the only mammal capable of true sustained flight?',
    questionHi: 'निम्नलिखित में से कौन सा स्तनधारी (Mammal) सच में उड़ सकता है?',
    questionHinglish: 'Nimnlikhit mein se kaun sa mammal sach mein ud sakta hai?',
    options: ['Flying Squirrel', 'Bat', 'Ostrich', 'Penguin'],
    optionsHi: ['उड़ने वाली गिलहरी', 'चमगादड़', 'शुतुरमुर्ग', 'पेंगुइन'],
    correctIndex: 1,
    funFact: 'Bats are the only flying mammals; flying squirrels can only glide.',
    funFactHi: 'चमगादड़ एकमात्र स्तनधारी है जो सच में उड़ सकता है; गिलहरी केवल ग्लाइड करती है।',
  },
  {
    id: 'm4',
    category: 'space',
    difficulty: 'medium',
    question: 'Which gas makes up about 78% of the air around Earth?',
    questionHi: 'पृथ्वी की हवा में लगभग 78% कौन सी गैस होती है?',
    questionHinglish: 'Prithvi ki hawa mein lagbhag 78 pratishat kaun si gas hoti hai?',
    options: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Hydrogen'],
    optionsHi: ['ऑक्सीजन', 'कार्बन डाइऑक्साइड', 'नाइट्रोजन', 'हाइड्रोजन'],
    correctIndex: 2,
    funFact: 'Earth’s atmosphere is roughly 78% nitrogen and 21% oxygen.',
    funFactHi: 'पृथ्वी के वायुमंडल में लगभग 78% नाइट्रोजन और 21% ऑक्सीजन है।',
  },
  {
    id: 'm5',
    category: 'gk',
    difficulty: 'medium',
    question: 'Who wrote the Indian national anthem "Jana Gana Mana"?',
    questionHi: 'भारत का राष्ट्रगान "जन गण मन" किसने लिखा था?',
    questionHinglish: 'Bharat ka rashtragaan Jana Gana Mana kisne likha tha?',
    options: ['Bankim Chandra Chatterjee', 'Rabindranath Tagore', 'Sarojini Naidu', 'Premchand'],
    optionsHi: ['बंकिम चंद्र चटर्जी', 'रवींद्रनाथ टैगोर', 'सरोजिनी नायडू', 'मुंशी प्रेमचंद'],
    correctIndex: 1,
    funFact: 'Rabindranath Tagore was also the first Asian to win a Nobel Prize!',
    funFactHi: 'रवींद्रनाथ टैगोर नोबेल पुरस्कार जीतने वाले पहले एशियाई व्यक्ति थे!',
  },
  {
    id: 'm6',
    category: 'animals',
    difficulty: 'medium',
    question: 'Which bird is the only bird known to fly backwards?',
    questionHi: 'कौन सा पक्षी पीछे की ओर भी उड़ सकता है?',
    questionHinglish: 'Kaun sa pakshi peeche ki aur bhi ud sakta hai?',
    options: ['Crow', 'Hummingbird', 'Owl', 'Flamingo'],
    optionsHi: ['कौआ', 'हमिंगबर्ड', 'उल्लू', 'फ्लेमिंगो'],
    correctIndex: 1,
    funFact: 'Hummingbirds beat their wings up to 80 times per second!',
    funFactHi: 'हमिंगबर्ड एक सेकंड में लगभग 80 बार अपने पंख फड़फड़ा सकती है!',
  },
  {
    id: 'h1',
    category: 'space',
    difficulty: 'hard',
    question: 'Which vitamin does human skin naturally make when exposed to morning sunlight?',
    questionHi: 'सुबह की धूप में हमारी त्वचा प्राकृतिक रूप से कौन सा विटामिन बनाती है?',
    questionHinglish: 'Subah ki dhoop mein hamari twacha prakritik roop se kaun sa vitamin banati hai?',
    options: ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin B12'],
    optionsHi: ['विटामिन A', 'विटामिन C', 'विटामिन D', 'विटामिन B12'],
    correctIndex: 2,
    funFact: 'Vitamin D helps our bones absorb calcium and stay strong!',
    funFactHi: 'विटामिन D हमारी हड्डियों को कैल्शियम सोखने और मज़बूत रहने में मदद करता है!',
  },
  {
    id: 'h2',
    category: 'animals',
    difficulty: 'hard',
    question: 'What is the hardest naturally occurring substance in the human body?',
    questionHi: 'मानव शरीर का सबसे कठोर प्राकृतिक पदार्थ कौन सा है?',
    questionHinglish: 'Maanav shareer ka sabse kathor prakritik padarth kaun sa hai?',
    options: ['Skull Bone', 'Tooth Enamel', 'Knee Cap', 'Fingernail'],
    optionsHi: ['खोपड़ी की हड्डी', 'दांतों का इनेमल', 'घुटने की हड्डी', 'नाखून'],
    correctIndex: 1,
    funFact: 'Tooth enamel is even harder than bone!',
    funFactHi: 'दांतों का इनेमल हमारी हड्डियों से भी ज़्यादा मज़बूत और कठोर होता है!',
  },
  {
    id: 'h3',
    category: 'gk',
    difficulty: 'hard',
    question: 'Which Indian state has the longest coastline along the sea?',
    questionHi: 'भारत के किस राज्य की समुद्री तटरेखा (Coastline) सबसे लंबी है?',
    questionHinglish: 'Bharat ke kis rajya ki samudri tatrekha sabse lambi hai?',
    options: ['Maharashtra', 'Tamil Nadu', 'Gujarat', 'Kerala'],
    optionsHi: ['महाराष्ट्र', 'तमिलनाडु', 'गुजरात', 'केरल'],
    correctIndex: 2,
    funFact: 'Gujarat’s coastline stretches over 1,600 kilometers along the Arabian Sea!',
    funFactHi: 'गुजरात की समुद्री तटरेखा अरब सागर के किनारे 1,600 किमी से ज़्यादा लंबी है!',
  },
  {
    id: 'h4',
    category: 'gk',
    difficulty: 'hard',
    question: 'Who was the first woman Prime Minister of India?',
    questionHi: 'भारत की पहली महिला प्रधानमंत्री कौन थीं?',
    questionHinglish: 'Bharat ki pehli mahila pradhanmantri kaun theen?',
    options: ['Pratibha Patil', 'Indira Gandhi', 'Sarojini Naidu', 'Sucheta Kripalani'],
    optionsHi: ['प्रतिभा पाटिल', 'इंदिरा गांधी', 'सरोजिनी नायडू', 'सुचेता कृपलानी'],
    correctIndex: 1,
    funFact: 'Indira Gandhi became Prime Minister in January 1966.',
    funFactHi: 'इंदिरा गांधी जनवरी 1966 में भारत की पहली महिला प्रधानमंत्री बनी थीं।',
  },
  {
    id: 'x1',
    category: 'space',
    difficulty: 'expert',
    question: 'Which spacecraft became the first human-made object to enter interstellar space in 2012?',
    questionHi: '2012 में अंतरतारकीय अंतरिक्ष (Interstellar Space) में प्रवेश करने वाला पहला मानव-निर्मित यान कौन सा था?',
    questionHinglish: '2012 mein interstellar space mein pravesh karne wala pehla manav nirmit yaan kaun sa tha?',
    options: ['Pioneer 10', 'Voyager 1', 'Cassini', 'New Horizons'],
    optionsHi: ['पायनियर 10', 'वॉयेजर 1', 'कैसिनी', 'न्यू होराइजन्स'],
    correctIndex: 1,
    funFact: 'Voyager 1 carries the Golden Record with greetings in 55 languages including Hindi!',
    funFactHi: 'वॉयेजर-1 में गोल्डन रिकॉर्ड है, जिसमें हिंदी समेत 55 भाषाओं में संदेश हैं!',
  },
  {
    id: 'x2',
    category: 'gk',
    difficulty: 'expert',
    question: 'Who was the first Indian scientist to win a Nobel Prize (for Physics in 1930)?',
    questionHi: 'भौतिकी (Physics) में नोबेल पुरस्कार जीतने वाले पहले भारतीय वैज्ञानिक कौन थे (1930)?',
    questionHinglish: 'Physics mein Nobel puraskar jeetne wale pehle Bharatiya vaigyanik kaun the?',
    options: ['Homi J. Bhabha', 'S. Chandrasekhar', 'Sir C.V. Raman', 'Jagadish Chandra Bose'],
    optionsHi: ['होमी जे. भाभा', 'एस. चंद्रशेखर', 'सर सी.वी. रमन', 'जगदीश चंद्र बोस'],
    correctIndex: 2,
    funFact: 'National Science Day (28 February) celebrates the discovery of the Raman Effect!',
    funFactHi: '28 फ़रवरी को "रमन प्रभाव" की खोज की याद में राष्ट्रीय विज्ञान दिवस मनाया जाता है!',
  },
  {
    id: 'x3',
    category: 'gk',
    difficulty: 'expert',
    question: 'Which is the only floating National Park in the world, located in Manipur, India?',
    questionHi: 'मणिपुर (भारत) में स्थित दुनिया का एकमात्र तैरता हुआ राष्ट्रीय उद्यान कौन सा है?',
    questionHinglish: 'Manipur mein sthit duniya ka ekmatra tairta hua national park kaun sa hai?',
    options: ['Kaziranga', 'Keibul Lamjao', 'Sundarbans', 'Nanda Devi'],
    optionsHi: ['काज़ीरंगा', 'केइबुल लामजाओ', 'सुंदरवन', 'नंदा देवी'],
    correctIndex: 1,
    funFact: 'Keibul Lamjao floats on Loktak Lake over matted vegetation called phumdis!',
    funFactHi: 'केइबुल लामजाओ लोकतक झील पर तैरती वनस्पतियों (फुमडी) पर बना अनोखा पार्क है!',
  },
  {
    id: 'x4',
    category: 'animals',
    difficulty: 'expert',
    question: 'Which chemical element gives human blood its bright red color by binding oxygen?',
    questionHi: 'ऑक्सीजन से जुड़कर मानव रक्त को लाल रंग देने वाला मुख्य तत्व कौन सा है?',
    questionHinglish: 'Oxygen se judkar maanav rakt ko laal rang dene wala tatva kaun sa hai?',
    options: ['Calcium', 'Iron', 'Potassium', 'Magnesium'],
    optionsHi: ['कैल्शियम', 'लोहा (Iron)', 'पोटैशियम', 'मैग्नीशियम'],
    correctIndex: 1,
    funFact: 'Hemoglobin contains iron atoms that carry oxygen from your lungs to every cell!',
    funFactHi: 'हीमोग्लोबिन में मौजूद आयरन फेफड़ों से शरीर की हर कोशिका तक ऑक्सीजन पहुँचाता है!',
  },
];

// Combine Curated + Fact Matrix + Procedural Math into 5,500+ unique bilingual questions
const QUESTIONS = [
  ...CURATED_QUESTIONS,
  ...buildFactQuestions(),
  ...buildMathQuestions(),
];

const CATEGORIES_CYCLE = ['gk', 'space', 'animals', 'math'];
const recentQuestionIds = [];
const MAX_RECENT_MEMORY = 2500;

function rememberQuestionId(id) {
  recentQuestionIds.push(id);
  if (recentQuestionIds.length > MAX_RECENT_MEMORY) {
    recentQuestionIds.shift();
  }
}

function pickRandomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Selects progressive-difficulty questions aligned to the KBC prize ladder
 * (Easy -> Medium -> Hard -> Expert for ₹7 Crore), balancing categories and
 * avoiding recently asked questions across games.
 */
function selectQuestions({ category = 'all', difficulty = 'progressive', count = 16 } = {}) {
  const ladder = getLadderForRounds(count);
  const usedInMatch = new Set();
  const recentSet = new Set(recentQuestionIds);

  return ladder.map((step, idx) => {
    const targetDifficulty =
      difficulty === 'progressive' || difficulty === 'mixed' ? step.difficulty : difficulty;
    const preferredCat = category === 'all' ? CATEGORIES_CYCLE[idx % CATEGORIES_CYCLE.length] : category;

    const findPool = (catFilter, diffFilter, skipRecent) =>
      QUESTIONS.filter(
        (q) =>
          !usedInMatch.has(q.id) &&
          (!skipRecent || !recentSet.has(q.id)) &&
          (!diffFilter || q.difficulty === diffFilter) &&
          (!catFilter || q.category === catFilter)
      );

    let pool = findPool(preferredCat, targetDifficulty, true);
    if (pool.length === 0) pool = findPool(category === 'all' ? null : category, targetDifficulty, true);
    if (pool.length === 0) pool = findPool(preferredCat, targetDifficulty, false);
    if (pool.length === 0) pool = findPool(null, targetDifficulty, true);
    if (pool.length === 0) pool = findPool(null, null, false);

    const chosen = pickRandomItem(pool);
    usedInMatch.add(chosen.id);
    rememberQuestionId(chosen.id);

    return {
      ...chosen,
      prizeAmount: step.amount,
      prizeLabel: step.label,
      isMilestone: step.milestone,
      ladderLevel: step.level,
    };
  });
}

module.exports = {
  QUESTIONS,
  selectQuestions,
  recentQuestionIds,
};
