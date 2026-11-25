// Dump all decompiled functions + string references for SFPACK.EXE
// @category SFPackRE
import ghidra.app.decompiler.*;
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.data.StringDataInstance;
import ghidra.program.model.listing.*;
import ghidra.program.model.symbol.*;
import java.io.*;
import java.util.*;

public class DumpDecomp extends GhidraScript {
    @Override
    public void run() throws Exception {
        String outDir = System.getenv("SFRE_OUT");
        if (outDir == null) outDir = ".";
        new File(outDir).mkdirs();
        File decompDir = new File(outDir, "decomp");
        decompDir.mkdirs();

        DecompInterface di = new DecompInterface();
        DecompileOptions opts = new DecompileOptions();
        di.setOptions(opts);
        di.openProgram(currentProgram);

        StringBuilder all = new StringBuilder();
        FunctionManager fm = currentProgram.getFunctionManager();
        int n = 0, ok = 0;
        for (Function f : fm.getFunctions(true)) {
            n++;
            String name = f.getName();
            String addr = f.getEntryPoint().toString();
            all.append("\n/* ===== ").append(name).append(" @ ").append(addr)
               .append("  size=").append(f.getBody().getNumAddresses()).append(" ===== */\n");
            try {
                DecompileResults res = di.decompileFunction(f, 60, monitor);
                if (res != null && res.decompileCompleted()) {
                    ok++;
                    String c = res.getDecompiledFunction().getC();
                    all.append(c).append("\n");
                    FileWriter fw = new FileWriter(new File(decompDir, addr + "_" + sanitize(name) + ".c"));
                    fw.write("// " + name + " @ " + addr + "\n" + c);
                    fw.close();
                } else {
                    all.append("// decompile failed: ").append(res == null ? "null" : res.getErrorMessage()).append("\n");
                }
            } catch (Exception e) {
                all.append("// exception: ").append(e.toString()).append("\n");
            }
        }
        FileWriter fw = new FileWriter(new File(outDir, "decomp_all.c"));
        fw.write(all.toString());
        fw.close();

        // string table with xrefs
        StringBuilder sb = new StringBuilder();
        DataIterator dit = currentProgram.getListing().getDefinedData(true);
        while (dit.hasNext()) {
            Data d = dit.next();
            if (d == null) continue;
            if (d.getValue() instanceof String) {
                String s = (String) d.getValue();
                sb.append(String.format("%s\t%s", d.getAddress(), escape(s)));
                ReferenceIterator ri = currentProgram.getReferenceManager().getReferencesTo(d.getAddress());
                boolean first = true;
                for (Reference r : ri) {
                    sb.append(first ? "\t" : ",");
                    first = false;
                    Function cf = fm.getFunctionContaining(r.getFromAddress());
                    sb.append(r.getFromAddress()).append("(")
                      .append(cf != null ? cf.getName() : "?").append(")");
                }
                sb.append("\n");
            }
        }
        // additionally: raw ascii strings not defined as data
        FileWriter sfw = new FileWriter(new File(outDir, "ghidra_strings.txt"));
        sfw.write(sb.toString());
        sfw.close();

        println("functions=" + n + " decompiled=" + ok);
        di.dispose();
    }

    private String sanitize(String s) {
        return s.replaceAll("[^A-Za-z0-9_.-]", "_");
    }

    private String escape(String s) {
        StringBuilder b = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c == '\n') b.append("\\n");
            else if (c == '\t') b.append("\\t");
            else if (c < 0x20 || c > 0x7e) b.append(String.format("\\x%02x", (int) c));
            else b.append(c);
        }
        return b.toString();
    }
}
