// Season 1 data, shared by every version of the work. Facts are paraphrased from the linked sources.
window.S1 = (() => {
const S = {
 gov:["govexec.com","https://govexec.com/technology/2015/11/how-digital-swat-team-drove-home-obamas-college-scorecard/124002"],
 cat:["catalog.data.gov","https://catalog.data.gov/dataset/college-scorecard"],
 wikiGel:["wikipedia.org","https://en.wikipedia.org/wiki/Lisa_Gelobter"],
 bp:["blackpast.org","https://new.blackpast.org/?p=67983"],
 wil:["wikipedia.org","https://en.wikipedia.org/wiki/Steve_Wilhite"],
 fc:["fastcompany.com","https://www.fastcompany.com/90734869/history-of-gif-steve-wilhite"],
 kv:["wikipedia.org","https://en.wikipedia.org/wiki/James_Kvaal"],
 fsa:["fsapartners.ed.gov","https://fsapartners.ed.gov/knowledge-center/library/electronic-announcements/2017-01-13/general-subject-updated-data-college-scorecard-and-financial-aid-shopping-sheet"],
 ihe:["insidehighered.com","https://www.insidehighered.com/news/2017/01/16/feds-data-error-inflated-loan-repayment-rates-college-scorecard"],
 kel:["robertkelchen.com","https://robertkelchen.com/2017/01/13/how-much-did-a-coding-error-affect-student-loan-repayment-rates/"],
 mon:["insidehighered.com","https://www.insidehighered.com/news/2017/02/15/profits-say-obama-administration-data-error-undermines-borrower-defense-and-gainful"],
 gcc:["gcc.edu","https://www.gcc.edu/Home/News-Archive/News-Article/federal-scorecard-continues-to-fail-students-and-families"],
 gt:["govtech.com","https://www.govtech.com/education/higher-ed/Obamas-College-Scorecard-Incomplete.html"],
 col:["hillsdalecollegian.com","https://hillsdalecollegian.com/?p=22259"],
 fnn:["federalnewsnetwork.com","https://federalnewsnetwork.com/reorganization/2025/03/after-rocky-history-gsa-shuts-down-18f-office/"],
 ng:["nextgov.com","https://www.nextgov.com/people/2025/03/gsa-eliminates-18f/403400/"],
 fast:["fastcompany.com","https://www.fastcompany.com/91292384/remembering-how-18f-modernized-government-technology"],
 naicu:["naicu.edu","https://www.naicu.edu/policy-advocacy/regulation/college-scorecard"],
 wikiCS:["wikipedia.org","https://en.wikipedia.org/wiki/College_Scorecard"],
 ucsb:["presidency.ucsb.edu","https://www.presidency.ucsb.edu/documents/fact-sheet-empowering-students-choose-the-college-that-right-for-them"],
 npr:["npr.org","https://www.npr.org/transcripts/nx-s1-5317569"],
 man:["manovich.net","http://manovich.net/index.php/projects/database-as-a-symbolic-form"],
 buzz:["buzzfeednews.com","https://www.buzzfeednews.com/article/mollyhensleyclancy/the-white-house-has-a-new-system-for-scoring-colleges"]
};
// t: p person, a absence, c coincidence. d: dates for the drawing (YYYY-MM-DD, partial allowed)
const F = [
 {id:"P1",t:"p",n:"Lisa Gelobter",r:"Chief Digital Service Officer, Department of Education, from April 2015",f:["Led the product side of the rebuilt Scorecard; the team interviewed about 9,000 students, parents and officials.","Earlier worked on Shockwave at Macromedia, the launch of Hulu and BET's digital arm.","Many websites credit her with inventing the GIF. The sources that cite their own sources say Shockwave."],s:["gov","wikiGel","bp"],d:["2015-04"]},
 {id:"P2",t:"p",n:"Steve Wilhite",r:"CompuServe engineer, 1948 to 2022",f:["Led the CompuServe team that made the GIF, which debuted on 15 June 1987.","Received a Webby lifetime award in 2013; died on 14 March 2022.","Online, his invention keeps being reassigned to P1."],s:["wil","fc"],d:["1987-06-15","2022-03-14"]},
 {id:"P3",t:"p",n:"Shawn Allen",r:"Front-end design lead, 18F, from July 2015",f:["Built the site mobile-first, by a build, measure, learn loop rather than a fixed list of requirements."],s:["gov"],d:["2015-07"]},
 {id:"P4",t:"p",n:"James Kvaal",r:"Deputy director, White House Domestic Policy Council",f:["Responsible for the federal college ratings plan that became the Scorecard.","Under Secretary of Education from September 2021 to 20 January 2025."],s:["gov","kv"],d:["2013-08","2021-09-14","2025-01-20"]},
 {id:"P5",t:"p",n:"Terry Hartle",r:"American Council on Education",f:["In December 2014 warned that the department had neither a clear framework nor the data for ratings."],s:["gov"],d:["2014-12"]},
 {id:"P6",t:"p",n:"Patricia McGuire",r:"President, Trinity Washington University",f:["Criticised the data release in print."],s:["gov"],d:["2015-09"]},
 {id:"P7",t:"p",n:"Lynn Mahaffie",r:"Acting for the Assistant Secretary for Postsecondary Education",f:["Signed the notice of 13 January 2017 that a coding error had inflated the Scorecard's loan repayment rates.","It was the last Friday of the administration that built the Scorecard."],s:["fsa","ihe"],d:["2017-01-13"]},
 {id:"P8",t:"p",n:"Robert Kelchen",r:"Professor of education",f:["Recalculated the rates the day the correction came out: the three-year repayment rate fell from 63.8% to 43.6% across 4,158 colleges."],s:["kel"],d:["2017-01-13"]},
 {id:"P9",t:"p",n:"Jerome, Monroe College",r:"College official",f:["Suspected the Scorecard's figure for Monroe: 25% in 2009 negotiations, 57% on the Scorecard, 31% after the fix."],s:["mon"],d:["2017-02"]},
 {id:"P10",t:"p",n:"Paul McNulty",r:"President, Grove City College; former US deputy attorney general",f:["His college left the federal loan programme in 1996, so the Scorecard leaves it out.","Asked the department for a disclaimer that the Scorecard is not comprehensive."],s:["gcc","gt"],d:["1996","2015-11"]},
 {id:"P11",t:"p",n:"Thomas Shedd",r:"Director, GSA Technology Transformation Services",f:["At 1:01 a.m. on 1 March 2025 emailed 18F's staff that the office was non-critical and eliminated."],s:["ng","fnn"],d:["2025-03-01"]},
 {id:"A1",t:"a",n:"The contact",r:"Absence",f:["The catalogue lists the dataset's contact name as n/a."],s:["cat"],d:["2026-09-01"]},
 {id:"A2",t:"a",n:"The ratings system",r:"Absence: never built",f:["Proposed in August 2013, dropped by June 2015. The Scorecard is what was built in its place."],s:["naicu"],d:["2013-08","2015-06"]},
 {id:"A3",t:"a",n:"18F",r:"Absence: deleted",f:["Founded 19 March 2014 and named after its headquarters at 1800 F Street. Built the Scorecard.","Eliminated 1 March 2025; one GSA employee put the number affected at about 85."],s:["fast","fnn","ucsb"],d:["2014-03-19","2025-03-01"]},
 {id:"A4",t:"a",n:"Colleges outside the count",r:"Absence: by refusal",f:["Colleges that take no federal aid are not in the data: Hillsdale, Grove City, Christendom, Patrick Henry."],s:["gt","col"],d:["2015-09-12"]},
 {id:"A5",t:"a",n:"The students",r:"Absence: counted, not named",f:["The data describes millions of students and names none. Added after the curator's visit; left empty on purpose."],s:[],d:[]},
 {id:"C1",t:"c",n:"Hillsdale Free Will Baptist College",r:"Coincidence",f:["Moore, Oklahoma, 195 undergraduates: the only Hillsdale in the data while Hillsdale College is absent."],s:["col"],d:["2015-09"]},
 {id:"C2",t:"c",n:"Ten years to the day",r:"Coincidence",f:["The Scorecard launched on 12 September 2015. The catalogue says the dataset was last modified on 12 September 2025.","The catalogue's three dates for the dataset disagree with each other."],s:["cat","wikiCS"],d:["2015-09-12","2025-09-12"]}
];
// [from, to, verb phrase, type d/c/m/a]
const E = [
 ["P1","SC","led the product build of","d"],["P3","SC","designed the front end of","d"],["A3","SC","built","d"],["P3","A3","worked at","d"],
 ["P4","A2","was responsible for","d"],["A2","SC","became, once abandoned,","d"],["P5","A2","warned against","d"],["P6","SC","criticised the release of","d"],
 ["P7","SC","announced the correction to","d"],["P8","SC","recalculated the rates of","d"],["P9","SC","doubted its own figure in","d"],
 ["P10","A4","speaks for","d"],["A4","SC","is absent from","a"],["P11","A3","eliminated","d"],
 ["P1","P2","is credited online with the invention of","d"],["C1","A4","shares a name with a college in","c"],["C2","SC","marks ten years since the launch of","c"],
 ["A1","A3","is, like the team that built it, a name the record no longer holds:","m"],["P2","SC","made a format that loops; the Scorecard repeats a ten-year wait:","m"],
 ["A5","SC","is counted but not named by","a"],["A1","SC","is the contact listed for","a"]
];
// The dig, in the order pages were met. w: a window on the desktop (source key, title, paraphrase). k: log kind.
const DIG = [
 {day:1,k:"opened",src:"cat",title:"College Scorecard · Data.gov",body:"Publisher: Office of Planning, Evaluation and Policy Development. Contact: n/a. Licence CC-BY. Three dates that do not agree.",line:"In the beginning there was a field marked contact."},
 {day:1,k:"notice",body:"Contact: n/a",line:"And the field said n/a."},
 {day:1,k:"move",body:"Outlier: the entry's three dates disagree",line:"Not applicable. Not available. No answer."},
 {day:1,k:"opened",src:"naicu",title:"College Scorecard · NAICU",body:"A ratings system was proposed in August 2013. By June 2015 the department had moved away from it. The Scorecard came out instead.",line:"Before the record there was a ranking that never happened."},
 {day:1,k:"opened",src:"ucsb",title:"Fact sheet · 12 September 2015",body:"The Scorecard was built by the US Digital Service and 18F, in short sprints, on an open API.",line:"It was built in sprints, on a Saturday, out of loan records kept since the nineties."},
 {day:1,k:"move",body:"Find the person: a record with no contact",line:"A record about millions of people. Whose name is on it?"},
 {day:2,k:"opened",src:"gov",title:"How a digital swat team drove home the scorecard",body:"Names: Gelobter, Allen, Kvaal, Hartle, McGuire, Goodlatte, Warner. About 9,000 people interviewed. Hillsdale and Grove City complained about being left out.",line:"Nine thousand people were asked what they needed."},
 {day:2,k:"move",body:"Name everyone",line:"Name everyone. Name everyone the page names."},
 {day:2,k:"opened",src:"wikiGel",title:"Lisa Gelobter · Wikipedia",body:"Shockwave at Macromedia, the launch of Hulu, BET's digital arm, then the Department of Education.",line:"One of them made the web move before she made it count."},
 {day:2,k:"unused",src:"bp",title:"“The woman who invented the GIF”",body:"Page after page gives her the GIF. Kept as evidence of a myth, not of a fact.",line:"The internet gives her an invention that was someone else's."},
 {day:2,k:"hyp",body:"Hypothesis 1: a public dataset has no author; n/a is the honest answer.",struck:true,line:"Maybe nobody wrote it. Maybe n/a is the truth."},
 {day:3,k:"visit",body:"Curator: where are the students?",line:"The curator asks where the students are."},
 {day:3,k:"opened",src:"fsa",title:"Updated data for College Scorecard · 13 January 2017",body:"A coding error in the repayment rates is corrected. Signed Lynn Mahaffie.",line:"On the last Friday a coding error confessed."},
 {day:3,k:"opened",src:"kel",title:"How much did a coding error affect repayment rates?",body:"Three-year repayment rate: 63.8% before, 43.6% after, across 4,158 colleges.",line:"Twenty points of people, put back."},
 {day:3,k:"opened",src:"mon",title:"For-profits say data error undermines rules",body:"Monroe College's rate: 25% in 2009, 57% on the Scorecard, 31% after the fix. Its official had doubted the number.",line:"Someone at a college in the Bronx had already done the sum."},
 {day:3,k:"move",body:"Fact-check the marvel",line:"Check the marvel."},
 {day:3,k:"opened",src:"wil",title:"Steve Wilhite · Wikipedia",body:"Led the CompuServe team that made the GIF, 1987. First image: an aeroplane. Died 14 March 2022.",line:"The GIF belongs to a man in Ohio who drew an aeroplane first."},
 {day:4,k:"opened",src:"col",title:"Hillsdale absent from federal college guide",body:"There is one Hillsdale in the database: Hillsdale Free Will Baptist College, Moore, Oklahoma, 195 undergraduates.",line:"There is a Hillsdale in the data. It is not that Hillsdale."},
 {day:4,k:"move",body:"Coincidence: a Hillsdale is in the data, just not that one",line:"A coincidence, and only a coincidence."},
 {day:4,k:"opened",src:"gcc",title:"Federal Scorecard continues to fail students and families",body:"Grove City takes no federal aid, so it is not counted. Its president asks for a disclaimer.",line:"Some colleges are missing because they said no."},
 {day:4,k:"move",body:"Absence: colleges that refuse to be counted",line:"Absence, by refusal."},
 {day:4,k:"hyp",body:"Hypothesis 2: the record keeps its numbers and drops its people. Breaker: Kelchen and Monroe re-entered the count from outside.",line:"The record keeps its numbers and drops its people."},
 {day:4,k:"opened",src:"kv",title:"James Kvaal · Wikipedia",body:"Responsible for the ratings plan that became the Scorecard. Under Secretary of Education until 20 January 2025.",line:"The man who wanted a ranking got a record instead."},
 {day:4,k:"unused",title:"PayScale return-on-investment rankings",body:"Opened, not used.",line:""},
 {day:5,k:"move",body:"What vanished: the team that built it",line:"What vanished? Look for what vanished."},
 {day:5,k:"opened",src:"fnn",title:"After rocky history, GSA shuts down 18F office",body:"18F deemed non-essential. About 85 people affected, by one employee's count.",line:"The team was named after an address: 1800 F Street."},
 {day:5,k:"opened",src:"ng",title:"GSA eliminates 18F",body:"The email went out at 1 a.m. The office was called non-critical. Signed Thomas Shedd.",line:"At one minute past one in the morning it was deleted."},
 {day:5,k:"opened",src:"npr",title:"NPR · 18F fired",body:"Team members said they had a full book of work for the coming year.",line:"They had a full year of work booked."},
 {day:5,k:"move",body:"Hinge date: 12 September, launch day and last-modified day, ten years apart",line:"Launched on the twelfth of September. Last modified on the twelfth of September. Ten years to the day."},
 {day:5,k:"move",body:"Return to n/a",line:"Back to the field marked contact."},
 {day:5,k:"stop",body:"Loop closed",line:"It still says n/a."}
];
const NAMES = F.filter(f=>f.t==="p").map(f=>f.n);
return {S,F,E,DIG,NAMES};
})();
