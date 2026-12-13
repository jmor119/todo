using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

internal static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        bool pilot = args.Length == 1 && args[0] == "--local";
        if (args.Length > 0 && !pilot) return;
#if NET8_0_OR_GREATER
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
#endif
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using var form = new Form {
            Text = pilot ? "Closing the Loops · Local test" : "Closing the Loops", Width = 1250, Height = 850,
            MinimumSize = new Size(420, 520), StartPosition = FormStartPosition.CenterScreen
        };
        form.Shown += async (_, _) =>
        {
            try
            {
                var storage = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "FierceSpeed", "ClosingTheLoops", pilot ? "LocalPilot" : "WebView");
                var env = await CoreWebView2Environment.CreateAsync(userDataFolder: storage);
                if (form.IsDisposed) return;
                var controller = await env.CreateCoreWebView2ControllerAsync(form.Handle);
                if (form.IsDisposed) { controller.Close(); return; }
                controller.Bounds = form.ClientRectangle;
                form.Resize += (_, _) => controller.Bounds = form.ClientRectangle;
                form.Move += (_, _) => controller.NotifyParentWindowPositionChanged();
                form.Activated += (_, _) => controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
                form.FormClosed += (_, _) => controller.Close();
                var core = controller.CoreWebView2;
                string origin = pilot ? "http://127.0.0.1:4173/" : "https://loops.local/";
                if (!pilot)
                {
                    core.SetVirtualHostNameToFolderMapping("loops.local", Path.Combine(AppContext.BaseDirectory, "app"),
                        CoreWebView2HostResourceAccessKind.DenyCors);
                }
                bool OpenHelp(string url)
                {
                    foreach (var page in new[] {"about.html", "privacy.html", "terms.html", "delete-account.html"})
                    {
                        if (url != origin + page) continue;
                        try
                        {
                            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(
                                "https://todo-c739d.web.app/" + page) { UseShellExecute = true });
                        }
                        catch (System.ComponentModel.Win32Exception)
                        {
                            MessageBox.Show("Open todo-c739d.web.app in a browser.");
                        }
                        return true;
                    }
                    return false;
                }
                core.NavigationStarting += (_, e) => e.Cancel = OpenHelp(e.Uri) || !e.Uri.StartsWith(origin, StringComparison.Ordinal);
                core.NewWindowRequested += (_, e) => { e.Handled = true; OpenHelp(e.Uri); };
                core.Settings.AreHostObjectsAllowed = false;
                core.Navigate(origin + "index.html");
            }
            catch (Exception)
            {
                MessageBox.Show("Unable to open the app. Check that Microsoft Edge WebView2 Runtime is installed.",
                    "Closing the Loops", MessageBoxButtons.OK, MessageBoxIcon.Error);
                form.Close();
            }
        };
        Application.Run(form);
    }
}
