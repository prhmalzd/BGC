import { ApiError } from "../account/api";

export async function tableApi(path:string,body?:unknown,signal?:AbortSignal):Promise<unknown>{
  const response=await fetch("/api/v1/participation/"+path,{
    method:body===undefined?"GET":"POST",headers:body===undefined?undefined:{"Content-Type":"application/json"},
    body:body===undefined?undefined:JSON.stringify(body),credentials:"same-origin",cache:"no-store",signal,
  });
  if(!response.ok) throw new ApiError(response.status);
  return response.json();
}

export function tableError(error:unknown){
  if(error instanceof ApiError){
    if(error.status===409) return "اطلاعات قرار یا ظرفیت تغییر کرده. دوباره بررسی کن.";
    if(error.status===403||error.status===401) return "برای این کار باید دسترسی داشته باشی.";
    if(error.status===400) return "اطلاعات واردشده رو بررسی کن.";
  }
  return "مشکلی پیش اومد. دوباره امتحان کن.";
}
