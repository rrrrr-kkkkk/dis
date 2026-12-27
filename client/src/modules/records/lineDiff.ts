export interface DiffLine {text:string;changed:boolean}
export function lineDiff(a:string,b:string):{left:DiffLine[];right:DiffLine[];added:number;removed:number} {
 const left=a.split('\n'),right=b.split('\n');
 // Bound quadratic work for pathological long notes.
 const matchesA=new Set<number>(),matchesB=new Set<number>();
 if(left.length*right.length<=500000){
   const table=Array.from({length:left.length+1},()=>new Uint16Array(right.length+1));
   for(let i=left.length-1;i>=0;i--)for(let j=right.length-1;j>=0;j--)table[i][j]=left[i]===right[j]?table[i+1][j+1]+1:Math.max(table[i+1][j],table[i][j+1]);
   let i=0,j=0;while(i<left.length&&j<right.length){if(left[i]===right[j]){matchesA.add(i++);matchesB.add(j++);}else if(table[i+1][j]>=table[i][j+1])i++;else j++;}
 }else{
   let i=0;while(i<left.length&&i<right.length&&left[i]===right[i]){matchesA.add(i);matchesB.add(i++);}
   let x=left.length-1,y=right.length-1;while(x>=i&&y>=i&&left[x]===right[y]){matchesA.add(x--);matchesB.add(y--);}
 }
 return {left:left.map((text,i)=>({text,changed:!matchesA.has(i)})),right:right.map((text,i)=>({text,changed:!matchesB.has(i)})),added:right.length-matchesB.size,removed:left.length-matchesA.size};
}
