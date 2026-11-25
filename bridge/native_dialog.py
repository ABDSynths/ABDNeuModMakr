"""Native OS directory selection dialog helper."""

import os
import subprocess
import sys


def _ps_single_quoted(v):
    return "'" + str(v).replace("'", "''") + "'"


def open_native_folder_dialog(initial_path="", title="Seleccionar carpeta"):
    """Open the native OS directory selection dialog in a clean child process."""
    start_dir = initial_path.strip() if isinstance(initial_path, str) else ""
    if start_dir and not os.path.isdir(start_dir):
        parent = os.path.dirname(start_dir)
        start_dir = parent if (parent and os.path.isdir(parent)) else os.getcwd()
    if not start_dir:
        start_dir = os.getcwd()

    tk_script = (
        "import sys, os, tkinter as tk\n"
        "from tkinter import filedialog\n"
        "root = tk.Tk()\n"
        "root.withdraw()\n"
        "try:\n"
        "    root.attributes('-topmost', True)\n"
        "except Exception:\n"
        "    pass\n"
        "chosen = filedialog.askdirectory(initialdir=sys.argv[1], title=sys.argv[2], mustexist=False)\n"
        "root.destroy()\n"
        "if chosen:\n"
        "    sys.stdout.write(os.path.normpath(chosen))\n"
    )
    try:
        proc = subprocess.run(
            [sys.executable, "-c", tk_script, start_dir, title],
            capture_output=True,
            text=True,
            timeout=120,
        )
        if proc.returncode == 0:
            selected = (proc.stdout or "").strip()
            if selected:
                return {"status": "ok", "path": os.path.normpath(selected), "cancelled": False}
            return {"status": "cancelled", "path": "", "cancelled": True}
    except Exception:
        pass

    # Fallback on Windows via PowerShell FolderBrowserDialog if tkinter is not installed
    if os.name == 'nt':
        ps_script = (
            "Add-Type -AssemblyName System.Windows.Forms; "
            "$dlg = New-Object System.Windows.Forms.FolderBrowserDialog; "
            f"$dlg.Description = {_ps_single_quoted(title)}; "
            f"$dlg.SelectedPath = {_ps_single_quoted(start_dir)}; "
            "$dlg.ShowNewFolderButton = $true; "
            "if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { "
            "Write-Output $dlg.SelectedPath }"
        )
        try:
            proc = subprocess.run(
                ["powershell", "-NoProfile", "-STA", "-Command", ps_script],
                capture_output=True,
                text=True,
                timeout=120,
            )
            if proc.returncode == 0:
                selected = (proc.stdout or "").strip()
                if selected:
                    return {"status": "ok", "path": os.path.normpath(selected), "cancelled": False}
                return {"status": "cancelled", "path": "", "cancelled": True}
        except Exception as ex:
            return {"status": "error", "path": "", "cancelled": False, "error": str(ex)}

    return {"status": "cancelled", "path": "", "cancelled": True}
