import { ApiError } from "../account/api";
export async function gamesApi(path="",body?:unknown,signal?:AbortSignal):Promise<unknown>{
  const response=await fetch("/api/v1/games"+path,{
    method:body===undefined?"GET":"POST",
    headers:body===undefined?undefined:{"Content-Type":"application/json"},
    body:body===undefined?undefined:JSON.stringify(body),credentials:"same-origin",cache:"no-store",signal,
  });
  if(!response.ok)throw new ApiError(response.status);
  return response.json();
}
