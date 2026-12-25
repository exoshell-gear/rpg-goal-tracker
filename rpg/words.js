// The big button always says something that you do. It changes, so it stays fun, and it never sounds happy when something bad has happened.
const BIG={
 completed:['Pretend that it was easy','Walk home like a hero','Act as if you do this every day','Go and look for more trouble','Tell everybody about it','Wash your face and move on'],
 abandoned:['Never speak of this again','Look at your boots and walk on','Find something easier','Tell yourself that it was a plan'],
 resolved:['Pretend that you were just leaving','Be faster next time','See who else needs you'],
 failed:['Open one eye','Try to sit up','Find out what still works'],
 page:['And then?','What happened next?','Keep listening','Go on'],
 'Keep walking':['Keep walking','Follow your boots','One foot, then the other','Keep walking and look brave'],
 'Walk home':['Walk home','Head for home','Turn toward home']
};
const NIGHT=['Keep walking, but faster','Walk on, and do not look back','Follow your boots in the dark'];
export function big(kind,turn=0,scene){const l=kind==='Keep walking'&&scene?.time==='Night'?NIGHT:BIG[kind];return l?l[Math.abs(turn)%l.length]:kind==='quiet'?'Continue':kind;}
const SMALL=new Set(['Visit somebody','Somebody else','Wait and see what happens','Go to sleep','Say goodbye','Go back','Not now','Walk away','Leave quietly','Other ideas','Practice fighting','Stop']);
export const isSmall=label=>SMALL.has(label);
