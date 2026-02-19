window.SinchDashboardEditor = (function () {

    // Internal state
    let editorState = {
        profile: null,
        appId: ""
    };

    /**
     * Returns a set of DOM elements used in the Sinch Dashboard
     * configuration form.
     *
     * @returns {Object} An object containing the following properties:
     *   $profile {jQuery} The select element for the config profile.
     *   $app {jQuery} The select element for the app.
     */
    function els() {
        const root = $("#dialog-form");
        return {
            $profile: root.find("#select-config-profile"),
            $keySecret: root.find("#node-input-keySecret"),
            $app: root.find("#select-app")
        };
    }

    /**
     * Loads the initial profile configuration from a node.
     * @param {Object} node The node to initialize from.
     */
    function initConfigProfiles(node) {
        hydrateFromNode(node);
        loadProfiles(node, false);
    }

    /**
     * Initializes the Sinch Dashboard editor state from a node and
     * sets up event listeners.
     *
     * @param {Object} node The node to initialize from.
     */
    function initConfigProfilesAndApps(node) {
        hydrateFromNode(node);
        bindEvents();
        loadProfiles(node);
    }

    /**
     * If the node has a projectId, the editor state will be
     * populated with the node's configuration data. Otherwise, the
     * editor state will not be modified.
     *
     * @param {Object} node The node to initialize from.
     */
    function hydrateFromNode(node) {
        if (node.projectId) {
            editorState.profile = {
                projectId: node.projectId,
                region: node.region,
                keyId: node.keyId
            };
            editorState.appId = node.appId || "";
        }
    }

    /**
     * Loads available config profiles from the Manager Settings API
     * and renders them in the configuration form.
     *
     * @param {Object} node The node to load profiles for.
     */
    function loadProfiles(node, withApps = true) {
        const { $profile } = els();

        $profile
            .prop("disabled", true)
            .html('<option>Loading profiles…</option>');

        $.getJSON("sinch-conversation-api/config-profiles")
            .done(res => {
                const resolvedProfile = renderProfiles(node, res.configProfiles || []);

                // If the node has a projectId, load apps for that profile
                if (withApps && resolvedProfile) {
                    loadApps(resolvedProfile);
                }
            })
            .fail(() => {
                $profile.html('<option>Failed to load profiles</option>');
            })
            .always(() => {
                $profile.prop("disabled", false);
            });
    }

    /**
     * Renders the given list of profiles in the configuration form.
     * If no profiles are available, renders a "No profiles available" option.
     * If a profile is already selected in the node, selects that profile.
     * Otherwise, selects the first available profile.
     *
     * @param {Object} node The node to render profiles for.
     * @param {Array<Object>} profiles The list of profiles to render.
     */
    function renderProfiles(node, profiles) {
        const { $profile, $keySecret } = els();
        $profile.empty();

        if (!profiles.length) {
            $profile.append('<option>No profiles available</option>');
            return;
        }

        $profile.append('<option value="" disabled>Select profile</option>');

        let resolvedProfile = null;

        profiles.forEach(profile => {
            const selected = node.projectId === profile.projectId;

            $("<option>", {
                value: profile.projectId,
                text: profile.name,
                selected
            })
                .data("profile", profile)
                .appendTo($profile);

            if (selected) resolvedProfile = profile;
        });

        // First-time auto-select
        if (!resolvedProfile) {
            resolvedProfile = profiles[0];
            $profile.val(resolvedProfile.projectId);
        }

        // Update editor state
        editorState.profile = resolvedProfile;

        // Set keySecret in the hidden input
        $keySecret.val(resolvedProfile.keySecret);

        // return the resolved profile
        return resolvedProfile;
    }

    /**
     * Loads available apps from the Manager Settings API
     * and renders them in the configuration form.
     *
     * @param {Object} profile The profile to load apps for.
     */
    function loadApps(profile) {
        const { $app } = els();

        $app
            .prop("disabled", true)
            .html('<option>Loading apps…</option>');

        $.ajax({
            url: "sinch-conversation-api/apps",
            method: "POST",
            dataType: "json",
            data: {
                projectId: profile.projectId,
                region: profile.region,
                keyId: profile.keyId,
                keySecret: profile.keySecret
            }
        })
            .done(res => {
                renderApps(res.apps || []);
            })
            .fail(() => {
                $app.html('<option>Failed to load apps</option>');
            })
            .always(() => {
                $app.prop("disabled", false);
            });
    }

    function renderApps(apps) {
        const { $app } = els();
        $app.empty();

        if (!apps.length) {
            $app.append('<option>No apps available</option>');
            return;
        }

        $app.append('<option value="" disabled>Select app</option>');

        apps.forEach(app => {
            $("<option>", {
                value: app.id,
                text: app.display_name || app.id,
                selected: editorState.appId === app.id
            }).appendTo($app);
        });
    }

    /**
     * Binds change events to the select elements for the config
     * profile and app. When the config profile changes, it updates
     * the editor state and loads the associated apps. When the
     * app changes, it updates the editor state with the new
     * app ID.
     */
    function bindEvents() {
        const { $profile, $app, $keySecret } = els();

        $profile.on("change", function () {
            const profile = $(this).find(":selected").data("profile");
            if (!profile) return;

            // Update editor state and set keySecret in the hidden input
            editorState.profile = profile;
            editorState.appId = "";
            $keySecret.val(profile.keySecret);

            loadApps(profile);
        });

        $app.on("change", function () {
            editorState.appId = this.value;
        });
    }


    /**
     * Saves the node configuration with the given config profile and app ID.
     * Requires the following config profile fields to be set: projectId, region, keyId.
     * If withApps is true, requires the app ID to be set.
     * @param {Object} node The node to save.
     * @param {boolean} [withApps=true] Whether to save the app ID.
     * @returns {boolean} True if the node was saved successfully, false otherwise.
     */
    function save(node, withApps = true) {

        node.credentials = node.credentials || {};
        const keySecret = $("#node-input-keySecret").val();

        // Validate config profile
        if (
            !editorState.profile ||
            !editorState.profile.projectId ||
            !editorState.profile.region ||
            !editorState.profile.keyId ||
            !keySecret ||
            (withApps && !editorState.appId)
        ) {
            return false;
        }

        // Update node configuration
        node.projectId = editorState.profile.projectId;
        node.region = editorState.profile.region;
        node.keyId = editorState.profile.keyId;
        node.credentials.keySecret = keySecret;
        (withApps) && (node.appId = editorState.appId);

        return true;
    }

    // Public API

    return {
        initConfigProfiles,
        initConfigProfilesAndApps,
        save
    };

})();