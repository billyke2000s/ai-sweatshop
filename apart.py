"""Runs one worker in a place of their own inside Windows, which nobody sees.  python apart.py <program> <its arguments>
A hidden browser still takes hold of the real mouse when a page asks for it, as the office and most 3D games do.
Windows keeps the mouse, keyboard, screen and clipboard of each "window station" apart, so everything a worker starts
lives on another one. It also runs at a lower priority, so your own programs go first.
Words go in and out as if this was not here. office.py uses it for Claude, for every test browser and for
the project pictures. ChatGPT itself cannot live here: its own sandbox does not start, so only its test browser does."""
import ctypes, subprocess, sys
from ctypes import wintypes as w

class Startup(ctypes.Structure):
    _fields_ = [('cb', w.DWORD), ('a', w.LPWSTR), ('desktop', w.LPWSTR), ('title', w.LPWSTR)] + [(n, w.DWORD) for n in ('x', 'y', 'cx', 'cy', 'cw', 'ch', 'fill', 'flags')] + \
               [('show', w.WORD), ('b', w.WORD), ('c', ctypes.c_void_p), ('i', w.HANDLE), ('o', w.HANDLE), ('e', w.HANDLE)]
class Process(ctypes.Structure):
    _fields_ = [('p', w.HANDLE), ('t', w.HANDLE), ('pid', w.DWORD), ('tid', w.DWORD)]

def together(k):
    """Ties everything a worker starts to this program, so if it is stopped half way no hidden browser is left running. Gives back the knot and a way to undo it."""
    k.CreateJobObjectW.restype = w.HANDLE
    k.CreateJobObjectW.argtypes = [ctypes.c_void_p, w.LPCWSTR]
    k.SetInformationJobObject.argtypes = [w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD]
    k.AssignProcessToJobObject.argtypes = [w.HANDLE, w.HANDLE]
    k.ResumeThread.argtypes = [w.HANDLE]
    knot, size = k.CreateJobObjectW(None, None), 144 if ctypes.sizeof(ctypes.c_void_p) == 8 else 112
    def tie(on):
        about = (ctypes.c_uint32 * (size // 4))()       # JOBOBJECT_EXTENDED_LIMIT_INFORMATION: only its flags, 16 bytes in, are used
        about[4] = 0x2000 if on else 0                  # stop everything when this program goes
        return k.SetInformationJobObject(knot, 9, about, size)
    return knot, tie

def room(u, k):
    """Makes the place and gives back its name. A desktop alone is not enough: Windows still lets it hold the mouse.
    So it sits on a window station of its own, which has its own mouse and clipboard. Each worker has their own desktop there,
    because the memory Windows gives one is small."""
    for f in (u.GetProcessWindowStation, u.CreateWindowStationW, u.CreateDesktopW):
        f.restype = w.HANDLE
    u.CreateWindowStationW.argtypes = [w.LPCWSTR, w.DWORD, w.DWORD, ctypes.c_void_p]
    u.CreateDesktopW.argtypes = [w.LPCWSTR, ctypes.c_void_p, ctypes.c_void_p, w.DWORD, w.DWORD, ctypes.c_void_p]
    u.SetProcessWindowStation.argtypes = [w.HANDLE]
    u.GetUserObjectInformationW.argtypes = [w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD, ctypes.c_void_p]
    home, desk = u.GetProcessWindowStation(), 'staff-%d' % k.GetCurrentProcessId()
    station = u.CreateWindowStationW(None, 0, 0x37f, None)
    if not station or not u.SetProcessWindowStation(station):
        return None
    made = u.CreateDesktopW(desk, None, None, 0, 0x1ff, None)
    u.SetProcessWindowStation(home)
    name = ctypes.create_unicode_buffer(200)
    return name.value + '\\' + desk if made and u.GetUserObjectInformationW(station, 2, name, 400, None) else None

def main(cmd):
    k, u = ctypes.WinDLL('kernel32', use_last_error=True), ctypes.WinDLL('user32', use_last_error=True)
    place = room(u, k)
    if not place:
        sys.exit('Windows would not make a separate place for staff to work, so this job was not started. ' + ctypes.FormatError(ctypes.get_last_error()))
    k.GetStdHandle.restype = w.HANDLE
    k.SetHandleInformation.argtypes = [w.HANDLE, w.DWORD, w.DWORD]
    k.CreateProcessW.argtypes = [w.LPCWSTR, w.LPWSTR, ctypes.c_void_p, ctypes.c_void_p, w.BOOL, w.DWORD, ctypes.c_void_p, w.LPCWSTR, ctypes.c_void_p, ctypes.c_void_p]
    k.WaitForSingleObject.argtypes, k.GetExitCodeProcess.argtypes = [w.HANDLE, w.DWORD], [w.HANDLE, ctypes.POINTER(w.DWORD)]
    pipes = [k.GetStdHandle(n) for n in (-10 & 0xffffffff, -11 & 0xffffffff, -12 & 0xffffffff)]
    for h in pipes:
        k.SetHandleInformation(h, 1, 1)
    s, p = Startup(desktop=place, flags=0x100, i=pipes[0], o=pipes[1], e=pipes[2]), Process()
    s.cb = ctypes.sizeof(s)
    line = ctypes.create_unicode_buffer(subprocess.list2cmdline(cmd))
    if not k.CreateProcessW(None, line, None, None, True, subprocess.CREATE_NO_WINDOW | subprocess.BELOW_NORMAL_PRIORITY_CLASS | 4, None, None, ctypes.byref(s), ctypes.byref(p)):
        sys.exit('That program would not start: ' + ctypes.FormatError(ctypes.get_last_error()))
    knot, tie = together(k)
    tie(True)
    k.AssignProcessToJobObject(knot, p.p)
    k.ResumeThread(p.t)                             # it was started asleep, so nothing got away before the knot
    k.WaitForSingleObject(p.p, 0xffffffff)
    tie(False)                                      # it finished by itself, so anything it left running on purpose stays
    code = w.DWORD()
    k.GetExitCodeProcess(p.p, ctypes.byref(code))
    sys.stdout = sys.stderr = None
    raise SystemExit(code.value if code.value < 256 else 1)

if __name__ == '__main__':
    main(sys.argv[1:])
