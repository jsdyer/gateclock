export const samples = [
  {id:"bag", name:"Checked bag", arrival:"08:15", deadline:"10:00", next:false, bag:20, queue:25, screening:10, walk:15, reserve:15},
  {id:"short", name:"Tight timing", arrival:"16:20", deadline:"17:00", next:false, bag:0, queue:20, screening:10, walk:15, reserve:10},
  {id:"night", name:"Past midnight", arrival:"23:20", deadline:"00:30", next:true, bag:0, queue:20, screening:10, walk:20, reserve:15},
];
export const worker = "https://coolcode-mobility-api.jeffdyer.workers.dev";
export const timeoutMs = 14000;
export const maxAgeMinutes = 15;
export const maxStep = 360;
export const amsDisplayMinutes = 5;
