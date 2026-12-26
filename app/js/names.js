// Names for pilots, squadrons, companies and radio callsigns.
(function (G) {
  "use strict";
  const w = (s) => s.split(" ");
  const N = (G.NAMES = {
    first: {
      B: w("Jack Ryan Chris Mike Dan Alex Sam Nick Tom Matt Jess Kate Ben Luke Eric Amy Will Joe Sean Kyle Laura Rob Adam Tara Greg Paul Meg Scott Ian Dave"),
      Russia: w("Alexei Ivan Sergei Dmitri Mikhail Pavel Andrei Viktor Oleg Yuri Nikolai Roman Maxim Anton Igor Denis"), China: w("Wei Jun Lei Hao Ming Tao Bo Chen Feng Gang Yong Jian Peng Kai Long Bin"),
      Iran: w("Reza Amir Hossein Mehdi Ali Saeed Farhad Behrouz Kamran Dariush Majid Navid Omid Arash Babak Siavash"), Iraq: w("Ahmed Omar Yasin Tariq Khalid Salim Nabil Faris Hamid Adnan Sami Walid Mazin Qasim Jamal Raad"),
      Syria: w("Karim Bassam Fadi Ziad Nizar Rami Samir Tarek Hisham Marwan Ghassan Anas Wael Munir Khaled Adel"),
    },
    last: {
      B: w("Miller Carter Hayes Brooks Reed Foster Bennett Coleman Price Sullivan Barnes Griffin Walsh Palmer Hunter Mason Dixon Webb Ortiz Chavez Nolan Decker Lawson Pierce Kessler Doyle Hartman Ramsey Vaughn Holt Mercer Quinn Tucker Bishop Cross Lang Novak Berg Weber Moreau Rossi Jensen Larsen Visser Archer Drake Sutton Keller Boyd Parks"),
      Russia: w("Volkov Sokolov Morozov Lebedev Orlov Belov Karpov Zaitsev Gusev Titov Kozlov Pavlov Fedorov Mironov Baranov Kirov Vlasov Danilov Rogov Frolov"), China: w("Zhang Wang Li Zhao Liu Chen Yang Huang Wu Zhou Xu Sun Ma Zhu Hu Guo He Lin Gao Luo"),
      Iran: w("Karimi Hosseini Ahmadi Rahimi Moradi Jafari Kazemi Rostami Sadeghi Tehrani Shirazi Ebrahimi Zand Farahani Bahrami Nouri"), Iraq: w("Rashid Mansour Saleh Hamdan Aziz Kamal Jaber Nasser Hashim Latif Shakir Yousif Ibrahim Karam Fadhil Zaki"),
      Syria: w("Haddad Khoury Darwish Najjar Sabbagh Halabi Nassar Qasim Barakat Deeb Shaheen Issa Hamwi Younes Fares Taleb"),
    },
    // radio names DCS knows for each type, with their number in DCS
    call: {
      any: [["Enfield", 1], ["Springfield", 2], ["Uzi", 3], ["Colt", 4], ["Dodge", 5], ["Ford", 6], ["Chevy", 7]],
      "F-16C": [["Viper", 9], ["Venom", 10], ["Lobo", 11], ["Cowboy", 12], ["Python", 13], ["Rattler", 14], ["Panther", 15], ["Wolf", 16], ["Weasel", 17], ["Wild", 18], ["Ninja", 19], ["Jedi", 20]],
      "F/A-18C": [["Hornet", 9], ["Squid", 10], ["Ragin", 11], ["Roman", 12], ["Sting", 13], ["Jury", 14], ["Joker", 15], ["Ram", 16], ["Hawk", 17], ["Devil", 18], ["Check", 19], ["Snake", 20]],
      "F-15E": [["Dude", 9], ["Thud", 10], ["Gunny", 11], ["Trek", 12], ["Sniper", 13], ["Sled", 14], ["Best", 15], ["Jazz", 16], ["Rage", 17], ["Tahoe", 18]],
      "A-10C": [["Hawg", 9], ["Boar", 10], ["Pig", 11], ["Tusk", 12]], "B-1B": [["Bone", 9], ["Dark", 10], ["Vader", 11]], "B-52H": [["Buff", 9], ["Dump", 10], ["Kenworth", 11]],
      "AH-64D": [["Apache", 10], ["Crow", 11], ["Sioux", 13], ["Gatling", 14], ["Gunslinger", 15], ["Hammerhead", 16], ["Palehorse", 18], ["Saber", 20]], "C-17A": [["Heavy", 9], ["Trash", 10], ["Cargo", 11], ["Ascot", 12]], "UH-60": [["Dodge", 5], ["Chevy", 7]],
      "E-3A": [["Magic", 2]], "KC-135": [["Shell", 3]], "KC-135 MPRS": [["Texaco", 1]], "MQ-9": [["Pontiac", 8]],
    },
    sqn: {
      "F-16C": ["555th FS Triple Nickel", "510th FS Buzzards", "480th FS Warhawks", "77th FS Gamblers", "14th FS Samurais"], "F-15C": ["493rd FS Grim Reapers", "67th FS Fighting Cocks", "44th FS Vampire Bats"], "F-15E": ["494th FS Panthers", "492nd FS Bolars", "336th FS Rocketeers", "391st FS Bold Tigers"],
      "A-10C": ["74th FS Flying Tigers", "81st FS Panthers", "354th FS Bulldogs"], "F-4E": ["334th TFS Eagles", "3rd TFS Peugeots"], "AV-8B": ["VMA-311 Tomcats", "VMA-223 Bulldogs"], "AH-64D": ["1-101 AVN Expect No Mercy", "1-3 AVN Vipers"],
      "F/A-18C": ["VFA-34 Blue Blasters", "VFA-87 Golden Warriors", "VFA-131 Wildcats"], "F-14B": ["VF-103 Jolly Rogers", "VF-11 Red Rippers"], "B-1B": ["34th BS Thunderbirds"], "B-52H": ["96th BS Red Devils"], "E-3A": ["965th AACS"], "KC-135": ["351st ARS"], "KC-135 MPRS": ["909th ARS"], "MQ-9": ["432nd Wing"], "C-17A": ["816th EAS"], "UH-60": ["3-126 AVN"],
    },
    unit: {
      B: { tank: ["1-67 Armor", "3-69 Armor", "2-37 Armor", "1-35 Armor"], ifv: ["2-7 Cavalry", "1-15 Infantry", "3-7 Infantry", "1-30 Infantry"], arty: ["1-9 Field Artillery", "4-27 Field Artillery"], aa: ["1-3 Air Defense", "4-5 Air Defense"], sup: ["703rd Support", "15th Support"] },
      R: { tank: ["41st Tank Brigade", "17th Tank Brigade", "81st Tank Brigade", "4th Tank Brigade"], ifv: ["132nd Mech Brigade", "104th Mech Brigade", "60th Mech Brigade", "9th Mech Brigade"], arty: ["45th Artillery Regiment", "120th Artillery Regiment"], aa: ["39th Air Defense Regiment", "77th Air Defense Regiment"], sup: ["5th Supply Regiment", "22nd Supply Regiment"] },
    },
    letter: w("Alpha Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliet Kilo Lima"),
    ord: w("1st 2nd 3rd 4th 5th 6th 7th 8th 9th 10th 11th 12th"),
  });
  G.pilotName = (r, side, red) => { const k = side === "B" ? "B" : red; return red === "China" && side === "R" ? r.pick(N.last.China) + " " + r.pick(N.first.China) : r.pick(N.first[k]) + " " + r.pick(N.last[k]); };
})(globalThis.DCG);
