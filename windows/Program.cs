using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

internal static class Program
{
    [STAThread]
    static void Main()
    {
#if NET8_0_OR_GREATER
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
#endif
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using var form = new Form {
            Text = "Closing the Loops", Width = 1250, Height = 850,
            MinimumSize = new Size(420, 520), StartPosition = FormStartPosition.CenterScreen
        };
        form.Shown += async (_, _) =>
        {
            try
            {
                var storage = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "FierceSpeed", "ClosingTheLoops", "WebView");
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
                const string origin = "https://loops.local/";
                core.SetVirtualHostNameToFolderMapping("loops.local", Path.Combine(AppContext.BaseDirectory, "app"),
                    CoreWebView2HostResourceAccessKind.DenyCors);
                core.NavigationStarting += (_, e) => e.Cancel = !e.Uri.StartsWith(origin, StringComparison.Ordinal);
                core.NewWindowRequested += (_, e) => e.Handled = true;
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
