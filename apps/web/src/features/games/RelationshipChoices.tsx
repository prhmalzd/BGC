import type { GameRelationships } from "@bg/contracts";

export const relationshipOptions = [
  ["owns","دارمش"], ["wants","دلم می‌خواد بازی کنم"], ["teaches","می‌تونم یاد بدم"], ["played","بازی کردم"], ["favorite","عاشقشم"],
] as const;

export function RelationshipChoices({value,onChange,disabled=false}:{value:GameRelationships;onChange:(next:GameRelationships)=>void;disabled?:boolean}){
  return <div className="relationship-options">
    {relationshipOptions.map(([key,label])=><button key={key} type="button" aria-pressed={value[key]} disabled={disabled}
      className={`filter-control ${value[key]?"relationship-selected":""}`}
      onClick={()=>onChange({...value,[key]:!value[key]})}>{label}</button>)}
  </div>;
}
