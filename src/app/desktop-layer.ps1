$ErrorActionPreference='Stop'
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class MaiLayer {
  [DllImport("user32.dll")] static extern IntPtr FindWindow(string name,string title);
  [DllImport("user32.dll")] static extern IntPtr FindWindowEx(IntPtr root, IntPtr after, string name,string title);
  [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr hwnd,uint msg,IntPtr w,IntPtr l,uint flags,uint ms,out IntPtr result);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
  [DllImport("user32.dll",EntryPoint="GetWindowLongW")] static extern uint Style(IntPtr h,int i);
  [DllImport("user32.dll",EntryPoint="SetWindowLongW")] static extern uint SetStyle(IntPtr h,int i,uint style);
  [DllImport("user32.dll",SetLastError=true)] static extern IntPtr SetParent(IntPtr child,IntPtr parent);
  [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr child);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] struct Rect { public int left,top,right,bottom; }
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd,out Rect rect);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int width,int height,uint flags);
  public static bool Bind(long id,uint owner){
    IntPtr child=new IntPtr(id), zero=IntPtr.Zero, prog=FindWindow("Progman",null), result;
    uint pid;
    if(prog==zero||GetWindowThreadProcessId(child,out pid)==0||pid!=owner)return false;
    SendMessageTimeout(prog,0x052C,new IntPtr(13),new IntPtr(1),2,1000,out result);
    IntPtr top=zero;
    while((top=FindWindowEx(zero,top,null,null))!=zero){
      if(FindWindowEx(top,zero,"SHELLDLL_DefView",null)==zero)continue;
      IntPtr layer=FindWindowEx(zero,top,"WorkerW",null);
      if(layer==zero && top==prog)layer=FindWindowEx(prog,zero,"WorkerW",null);
      if(layer==zero||!IsWindowVisible(layer))return false;
      Rect target,desktop;
      if(!GetWindowRect(child,out target)||!GetWindowRect(layer,out desktop))return false;
      SetStyle(child,-16,(Style(child,-16)&~0x80000000u)|0x40000000u);
      SetParent(child,layer);
      return GetParent(child)==layer && SetWindowPos(child,zero,target.left-desktop.left,target.top-desktop.top,target.right-target.left,target.bottom-target.top,0x14);
    }
    return false;
  }
}
"@
if([MaiLayer]::Bind(__HANDLE__,__PID__)){Write-Output 'MAI_ATTACHED'}
