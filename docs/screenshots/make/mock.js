const guide = {overview:"Midterm 1 covers supply and demand, elasticity, and market efficiency (chapters 1 to 7). Expect graph-reading questions and short calculations; elasticity and surplus are weighted most heavily.",
groups:[
 {name:"Supply and demand",why:"Usually tested with shift-vs-movement graph questions",concepts:[
  {name:"Law of demand",weight:"high",explain:"Holding everything else constant, when the price of a good rises, the quantity demanded falls.",points:["Movement along the curve, not a shift","Caused only by the good's own price"],example:"Coffee goes from $3 to $4 and a café sells 20% fewer cups.",trap:"Confusing a change in quantity demanded with a change in demand."},
  {name:"Shifts in demand",weight:"high",explain:"Income, prices of related goods, tastes, expectations and number of buyers shift the whole curve.",points:["Normal vs inferior goods","Substitutes vs complements"],example:"A rise in tea prices shifts coffee demand right.",trap:"Thinking a price change shifts the curve."},
  {name:"Market equilibrium",weight:"medium",explain:"The price where quantity supplied equals quantity demanded.",points:["Surplus pushes price down","Shortage pushes price up"],example:"",trap:""}]},
 {name:"Elasticity",why:"Calculation questions using the midpoint method",concepts:[
  {name:"Price elasticity of demand",weight:"high",explain:"Percent change in quantity demanded divided by percent change in price.",points:["Elastic if > 1","Inelastic if < 1","Use the midpoint method"],example:"Price 10 to 12, quantity 100 to 80: elasticity ≈ 1.22 (elastic).",trap:"Forgetting the midpoint denominator."},
  {name:"Total revenue test",weight:"medium",explain:"If demand is elastic, a price increase lowers total revenue; if inelastic, it raises it.",points:[],example:"",trap:""}]},
 {name:"Market efficiency",why:"Expect surplus area on a graph",concepts:[
  {name:"Consumer surplus",weight:"high",explain:"Willingness to pay minus the price actually paid, summed over buyers.",points:["Area under demand, above price"],example:"",trap:""},
  {name:"Deadweight loss",weight:"medium",explain:"The fall in total surplus when a tax or price control moves the market away from equilibrium.",points:[],example:"",trap:"Counting tax revenue as a loss."}]},
 {name:"Government policy",why:"Price ceilings and floors",concepts:[
  {name:"Price ceilings",weight:"medium",explain:"A legal maximum price. Binding only if set below equilibrium, causing a shortage.",points:[],example:"Rent control.",trap:""}]}
]};
const test = {title:"Midterm 1 practice",questions:[
 {type:"mcq",concept:"Shifts in demand",q:"The price of tea rises sharply. What happens in the market for coffee, a substitute?",options:[
  {t:"Demand for coffee shifts right, raising price and quantity",ok:true,why:"Tea and coffee are substitutes, so buyers switch to coffee at every price."},
  {t:"Quantity demanded of coffee falls along the curve",ok:false,why:"A movement along the curve comes only from coffee's own price changing."},
  {t:"Supply of coffee shifts left",ok:false,why:"Tea prices affect buyers, not coffee producers' costs."},
  {t:"Nothing changes because tea is a different market",ok:false,why:"Related goods' prices are one of the demand shifters."}],explain:"A change in the price of a substitute shifts demand in the same direction."},
 {type:"mcq",concept:"Price elasticity of demand",q:"Price rises from $10 to $12 and quantity falls from 100 to 80. Using the midpoint method, demand is:",options:[
  {t:"Elastic (about 1.22)",ok:true,why:"%ΔQ = 20/90 ≈ 22.2%, %ΔP = 2/11 ≈ 18.2%, so 1.22 > 1."},
  {t:"Inelastic (about 0.82)",ok:false,why:"That is the ratio flipped: %ΔP over %ΔQ."},
  {t:"Unit elastic (exactly 1)",ok:false,why:"The percentage changes are not equal."},
  {t:"Perfectly inelastic",ok:false,why:"Quantity did change, so it cannot be perfectly inelastic."}],explain:"Elasticity is %ΔQ / %ΔP, using midpoints."},
 {type:"mcq",concept:"Deadweight loss",q:"Which is NOT part of the deadweight loss from a tax?",options:[{t:"Tax revenue collected by the government",ok:true,why:"Revenue is a transfer, not a loss."},{t:"Lost consumer surplus on trades that no longer happen",ok:false,why:"That is part of it."},{t:"Lost producer surplus on trades that no longer happen",ok:false,why:"That is part of it."},{t:"The triangle between supply and demand beyond the new quantity",ok:false,why:"That triangle is the deadweight loss."}],explain:"Deadweight loss is surplus nobody gets."}
]};
const cards = {cards:[
 {topic:"Supply and demand",front:"Law of demand",back:"As price rises, quantity demanded falls, all else equal.",key:true},
 {topic:"Supply and demand",front:"Inferior good",back:"A good whose demand falls when income rises.",key:false},
 {topic:"Elasticity",front:"Midpoint method",back:"(Q2−Q1)/avg Q ÷ (P2−P1)/avg P",key:true},
 {topic:"Market efficiency",front:"Consumer surplus",back:"Willingness to pay minus price paid.",key:true}]};
const chat = "Here's an easy way to remember it: **substitutes move together**. If tea gets pricier, people swap to coffee, so coffee demand goes up. Think \"swap = same direction\".";
module.exports = function reply(input) {
  const s = typeof input === 'string' ? input : JSON.stringify(input);
  if (s.includes('easy way to remember')) return chat;
  if (s.includes('"overview"')) return JSON.stringify(guide);
  if (s.includes('practice test for a student')) return JSON.stringify(test);
  if (s.includes('flashcard deck')) return JSON.stringify(cards);
  if (s.includes('"topics"')) return JSON.stringify({topics:["Supply and demand","Elasticity","Market efficiency"],cards:[[0,1],[0,0],[1,1],[2,1]]});
  return chat;
};
