window.SinchDashboardConfig = (function () {

    /* ---------- elements ---------- */
    function els() {
        return {
            $profile: $("#select-config-profile"),
            $app: $("#select-app")
        };
    }

    /* ---------- load config profiles ---------- */
    function loadConfigProfiles(node) {
        const { $profile } = els();

        $profile
            .prop("disabled", true)
            .empty()
            .append('<option value="">Loading config profiles…</option>');

        $.ajax({
            url: "/sinch-conversation-api/config-profiles",
            method: "GET",
            dataType: "json"
        })
            .done((res) => {
                renderConfigProfiles(node, res?.configProfiles || []);
            })
            .fail(() => {
                $profile
                    .empty()
                    .append('<option value="">Failed to load profiles</option>')
                    .css("color", "red");
            })
            .always(() => {
                $profile.prop("disabled", false);
            });
    }

    function renderConfigProfiles(node, profiles) {
        const { $profile, $app } = els();
        $profile.empty();

        if (!profiles.length) {
            $profile.append('<option value="">No config profiles available</option>');
            return;
        }

        $profile.append('<option value="" disabled>Select config profile</option>');

        let selectedProfile = null;

        profiles.forEach(profile => {
            if (!profile.projectId || !profile.name) return;

            const isSelected = node.projectId === profile.projectId;

            $("<option>", {
                value: profile.projectId,
                text: profile.name,
                selected: isSelected
            })
                .data("profile", profile)
                .appendTo($profile);

            if (isSelected) {
                selectedProfile = profile;
            }
        });

        // CASE 1: existing node → load its apps
        if (selectedProfile) {
            loadAppsFromProfile(node, selectedProfile);
            return;
        }

        // CASE 2: new node → auto-pick first profile
        const firstProfile = profiles[0];
        if (firstProfile) {
            $profile.val(firstProfile.projectId);

            node.projectId = firstProfile.projectId;
            node.region = firstProfile.region;
            node.keyId = firstProfile.keyId;
            node.keySecret = firstProfile.keySecret;

            loadAppsFromProfile(node, firstProfile);
        }
    }


    /* ---------- load apps (FIXED to your API) ---------- */
    function loadAppsFromProfile(node, profile) {
        const { $app } = els();

        $app.empty().append('<option value="">Loading apps…</option>').prop("disabled", true);

        $.ajax({
            url: "/sinch-conversation-api/apps",
            method: "POST",
            dataType: "json",
            data: {
                projectId: profile.projectId,
                region: profile.region,
                keyId: profile.keyId,
                keySecret: profile.keySecret
            },
            success: (res) => {
                renderApps(node, res.apps || []);
            },
            error: () => {
                $app
                    .empty()
                    .append('<option value="">Failed to load apps</option>')
                    .css("color", "red");
            },
            complete: () => {
                $app.prop("disabled", false);
            }
        });
    }

    function renderApps(node, apps) {
        const { $app } = els();
        $app.empty();

        if (!apps.length) {
            $app.append('<option value="">No apps available</option>');
            return;
        }

        $app.append('<option value="" disabled>Select app</option>');

        apps.forEach(app => {
            $("<option>", {
                value: app.id,
                text: app.display_name || app.id,
                selected: node.appId === app.id
            }).appendTo($app);
        });
    }

    /* ---------- events ---------- */
    function bindEvents(node) {
        const { $profile, $app } = els();

        $profile.on("change", function () {
            const profile = $(this).find(":selected").data("profile");
            if (!profile) return;

            // Persist config to node (runtime-usable)
            node.projectId = profile.projectId;
            node.region = profile.region;
            node.keyId = profile.keyId;
            node.keySecret = profile.keySecret;

            node.appId = "";
            $app.prop("disabled", true).empty().append('<option value="">Loading apps…</option>');
            loadAppsFromProfile(node, profile);
        });

        $app.on("change", function () {
            node.appId = this.value || "";
        });
    }

    /* ---------- validation ---------- */
    function validate(node) {
        return Boolean(
            node.projectId &&
            node.region &&
            node.keyId &&
            node.keySecret &&
            node.appId
        );
    }

    return {
        init(node) {
            loadConfigProfiles(node);
            bindEvents(node);

            // reload apps when editing existing node
            if (node.projectId && node.keyId && node.keySecret && node.region) {
                loadAppsFromProfile(node, {
                    projectId: node.projectId,
                    region: node.region,
                    keyId: node.keyId,
                    keySecret: node.keySecret
                });
            }
        },
        validate
    };

})();
