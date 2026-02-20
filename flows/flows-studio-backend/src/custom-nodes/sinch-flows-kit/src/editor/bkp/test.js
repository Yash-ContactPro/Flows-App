oneditprepare: function () {
    const $appSelect = $("#node-input-appId");
    const $configInput = $("#node-input-convapiConfiguration");

    const loadApps = (configNodeId) => {
        if (!configNodeId || configNodeId === "" || configNodeId === "_ADD_") {
            resetApps();
            return;
        }

        $appSelect.prop("disabled", true);
        $appSelect.html('<option value="">Loading apps…</option>');

        $.ajax({
            url: "/sinch-conversation-api/apps",
            method: "POST",
            dataType: "json",
            data: {
                configNodeId
            },
            success: (res) => {
                renderApps(res.apps || []);
            },
            error: () => {
                RED.notify(
                    "Failed to load apps for selected configuration",
                    "error"
                );
                resetApps();
            },
            complete: () => {
                $appSelect.prop("disabled", false);
            }
        });
    }

    const renderApps = (apps) => {
        let html = '<option value="" disabled>Select an app</option>';

        if (!apps.length) {
            html = '<option value="" disabled>No apps available</option>';
        } else {
            apps.forEach(app => {
                const selected = app.id === this.appId ? "selected" : "";
                html += `<option value="${app.id}" ${selected}>${app.display_name || app.id}</option>`;
            });
        }

        $appSelect.html(html);
    };

    const resetApps = () => {
        $appSelect.html('<option value="">Select an app</option>').prop("disabled", true);
    };

    loadApps(this.convapiConfiguration);

    // Reload apps when config changes
    $configInput.on("change", function () {
        loadApps(this.value);
    });


}