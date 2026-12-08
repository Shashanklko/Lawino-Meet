pipeline {
    agent any

    parameters {
        booleanParam(
            name: 'SKIP_TESTS',
            defaultValue: false,
            description: 'Skip Maven tests'
        )
    }

    environment {
        DOCKER_HUB_CREDS_ID = 'dockerhub-credentials'
        SWARM_SSH_KEY_ID = 'swarm-manager-ssh'
        SWARM_MANAGER_IP_ID = 'swarm-manager-ip'
        MAVEN_OPTS = '-Xmx1024m -XX:MaxMetaspaceSize=512m'
    }

    options {
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 90, unit: 'MINUTES')
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
    }

    triggers {
        githubPush()
        pollSCM('H/2 * * * *')
    }

    stages {
        stage('Checkout and Detect Changes') {
            steps {
                script {
                    def scmVars = checkout scm
                    def backend = [
                        'auth-service', 'user-service', 'appointment-service',
                        'meeting-service', 'notification-service', 'chat-service'
                    ]

                    def allComponents = backend + ['frontend', 'admin-frontend', 'gateway']
                    def selected = new LinkedHashSet()
                    def changedFiles = []

                    def currentCommit = sh(
                        script: 'git rev-parse HEAD',
                        returnStdout: true
                    ).trim()
                    def commit = currentCommit.take(7)

                    def normalizeBranch = { branch ->
                        branch.replaceFirst('^refs/heads/', '')
                            .replaceFirst('^refs/remotes/[^/]+/', '')
                            .replaceFirst('^origin/', '')
                    }

                    def currentBranch = (scmVars.get('GIT_LOCAL_BRANCH') ?: '').trim()
                    if (!currentBranch || ['detached', 'head', '**'].contains(currentBranch.toLowerCase())) {
                        currentBranch = (scmVars.get('GIT_BRANCH') ?: '').trim()
                    }
                    if (!currentBranch || ['detached', 'head', '**'].contains(currentBranch.toLowerCase())) {
                        def matchingRemoteBranches = sh(
                            script: "git for-each-ref --format='%(refname:short)' --points-at HEAD refs/remotes/origin",
                            returnStdout: true
                        ).readLines().collect { it.trim() }.findAll { it && !it.endsWith('/HEAD') }

                        // A detached commit is safe to associate with a branch only when
                        // exactly one origin branch points at it. Ambiguity falls back to full.
                        currentBranch = matchingRemoteBranches.size() == 1 ? matchingRemoteBranches[0] : ''
                    }
                    currentBranch = currentBranch
                        .replaceFirst('^refs/remotes/[^/]+/', '')
                        .replaceFirst('^origin/', '')
                        .replaceFirst('^refs/heads/', '')

                    def stateFile = '.jenkins-ci-state'
                    def previousBranch = ''
                    def previousCommit = ''
                    if (fileExists(stateFile)) {
                        try {
                            def stateLines = readFile(file: stateFile).readLines()
                            if (stateLines.size() >= 2) {
                                previousBranch = stateLines[0].trim()
                                previousCommit = stateLines[1].trim()
                            }
                        } catch (Exception stateReadError) {
                            echo "Could not read saved CI state; selecting a full deployment. ${stateReadError.message}"
                        }
                    }

                    echo "Current commit: ${currentCommit}"
                    echo "Current branch: ${currentBranch ?: '(unavailable)'}"
                    echo "Saved successful branch: ${previousBranch ?: '(missing)'}"
                    echo "Saved successful commit: ${previousCommit ?: '(missing)'}"

                    def fullStackDeployment = false
                    def fallbackReason = null

                    if (!currentBranch) {
                        fallbackReason = 'Current Git branch is unavailable or ambiguous'
                    } else if (!previousBranch || !previousCommit) {
                        fallbackReason = 'No previous successful branch and commit are saved in the workspace state file'
                    } else if (normalizeBranch(previousBranch) != normalizeBranch(currentBranch)) {
                        fallbackReason = "Saved successful state is for branch ${previousBranch}, not ${currentBranch}"
                    }

                    // Validate the full SHA, local object, and ancestry before diffing.
                    // Missing history (including shallow clones), first builds, and force-pushes
                    // take the safe full-build path.
                    if (!fallbackReason && !(previousCommit ==~ /[0-9a-fA-F]{40}/)) {
                        fallbackReason = 'Saved successful commit is not a full 40-character Git SHA'
                    } else if (!fallbackReason &&
                        sh(script: "git cat-file -e ${previousCommit}^{commit}", returnStatus: true) != 0) {
                        fallbackReason = 'Saved successful commit is not present in this checkout'
                    } else if (!fallbackReason &&
                        sh(script: "git merge-base --is-ancestor ${previousCommit} HEAD", returnStatus: true) != 0) {
                        fallbackReason = 'Saved successful commit is not an ancestor of this build'
                    } else if (!fallbackReason) {
                        echo "Verified change-detection baseline: ${previousCommit}"
                        changedFiles = sh(
                            script: "git diff --no-renames --name-only --diff-filter=ACDMRTUXB ${previousCommit} HEAD",
                            returnStdout: true
                        ).readLines().findAll { it?.trim() }
                    }

                    if (fallbackReason) {
                        selected.addAll(allComponents)
                        fullStackDeployment = true
                        echo "Change detection fallback: ${fallbackReason}. Selecting a full build and deployment."
                    } else {
                        echo "Changed files (${changedFiles.size()}):\n${changedFiles ? changedFiles.join('\n') : '(none)'}"

                        changedFiles.each { path ->
                            if (path == 'Jenkinsfile') {
                                // Pipeline-only changes do not change runtime images or Swarm services.
                            } else if (path == 'docker-stack-rds.yml' ||
                                path == 'docker-stack.yml' ||
                                path == 'docker-stack-mysql.yml' ||
                                path == 'docker-compose.yml' ||
                                path.startsWith('infrastructure/') ||
                                (path.startsWith('docker/') && !path.startsWith('docker/nginx/'))) {
                                selected.addAll(allComponents)
                                fullStackDeployment = true
                            } else if (path.startsWith('frontend/')) {
                                selected.add('frontend')
                            } else if (path.startsWith('admin-frontend/')) {
                                selected.add('admin-frontend')
                            } else if (path.startsWith('docker/nginx/')) {
                                selected.add('gateway')
                            } else if (path == 'pom.xml' || path.startsWith('.mvn/') ||
                                path == 'mvnw' || path == 'mvnw.cmd') {
                                // Root Maven configuration is treated as shared by all backend modules.
                                selected.addAll(backend)
                            } else if (path.startsWith('services/')) {
                                def serviceName = path.substring('services/'.length()).tokenize('/')[0]
                                if (backend.contains(serviceName)) {
                                    selected.add(serviceName)
                                } else {
                                    // Unknown/shared service files may affect every backend module.
                                    selected.addAll(backend)
                                }
                            } else if (path == 'README.md' || path.startsWith('docs/')) {
                                // Documentation changes do not produce runtime artifacts.
                            } else {
                                // Unclassified files are treated conservatively.
                                selected.addAll(allComponents)
                                fullStackDeployment = true
                            }
                        }
                    }

                    env.CI_BRANCH = currentBranch
                    env.CI_COMMIT = currentCommit
                    env.IMAGE_TAG = "${env.BUILD_NUMBER}-${commit}"
                    env.SELECTED_COMPONENTS = selected.join(',')
                    env.BACKEND_COMPONENTS = selected.findAll { backend.contains(it) }.join(',')
                    env.FULL_STACK_DEPLOY = fullStackDeployment ? 'true' : 'false'
                    env.DEPLOY_COMPONENTS = selected.join(',')

                    echo "Build mode: ${fullStackDeployment ? 'FULL STACK' : (selected ? 'SELECTIVE' : 'NO RUNTIME CHANGES')}"
                    echo "Components selected for build and push: ${selected ? selected.join(', ') : '(none)'}"
                    echo "Services selected for deployment: ${selected ? selected.join(', ') : '(none)'}"
                    echo "Image tag for this build: ${env.IMAGE_TAG}"
                }

                sh '''
                    set -eu
                    java -version
                    mvn -version
                    docker version --format '{{.Client.Version}}'
                '''
            }
        }

        stage('Build and Test Selected Backend Services') {
            when {
                expression { return env.BACKEND_COMPONENTS?.trim() }
            }
            steps {
                script {
                    def skip = params.SKIP_TESTS ? '-DskipTests=true' : ''
                    def modules = env.BACKEND_COMPONENTS.split(',').collect { "services/${it}" }.join(',')
                    withEnv(["BACKEND_MODULE_LIST=${modules}", "MAVEN_SKIP_ARGS=${skip}"]) {
                        sh '''
                            set -eu
                            MAVEN_SKIP_ARGS="${MAVEN_SKIP_ARGS:-}"
                            M2_REPO="$WORKSPACE/.m2/repository"
                            mkdir -p "$M2_REPO"
                            echo "Maven local repository: $M2_REPO"
                            echo "Building and testing selected backend modules: $BACKEND_MODULE_LIST"
                            mvn -B -U -pl "$BACKEND_MODULE_LIST" -am clean package $MAVEN_SKIP_ARGS \
                              -Dmaven.repo.local="$M2_REPO"
                        '''
                    }
                }
            }
            post {
                always {
                    script {
                        if ((env.BACKEND_COMPONENTS ?: '').trim()) {
                            def reports = env.BACKEND_COMPONENTS.split(',').collect {
                                "services/${it}/target/surefire-reports/TEST-*.xml"
                            }.join(',')
                            junit(testResults: reports, allowEmptyResults: true)
                        }
                    }
                }
            }
        }

        stage('Build Selected Docker Images') {
            when {
                expression { return (env.SELECTED_COMPONENTS ?: '').trim().length() > 0 }
            }
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: env.DOCKER_HUB_CREDS_ID,
                        usernameVariable: 'DOCKER_USER',
                        passwordVariable: 'DOCKER_PASS'
                    )
                ]) {
                    sh '''
                        set -eu
                        for component in $(printf '%s' "$SELECTED_COMPONENTS" | tr ',' ' '); do
                            case "$component" in
                                auth-service|user-service|appointment-service|meeting-service|notification-service|chat-service)
                                    context="services/$component"
                                    dockerfile="$context/Dockerfile"
                                    ;;
                                frontend|admin-frontend)
                                    context="$component"
                                    dockerfile="$context/Dockerfile"
                                    ;;
                                gateway)
                                    context="docker/nginx"
                                    dockerfile="$context/Dockerfile"
                                    ;;
                                *)
                                    echo "Unknown image component: $component" >&2
                                    exit 1
                                    ;;
                            esac

                            echo "Building image: $DOCKER_USER/$component:$IMAGE_TAG"
                            docker build \
                              -t "$DOCKER_USER/$component:$IMAGE_TAG" \
                              -t "$DOCKER_USER/$component:latest" \
                              -f "$dockerfile" "$context"
                        done
                    '''
                }
            }
        }

        stage('Push Selected Docker Images') {
            when {
                expression { return (env.SELECTED_COMPONENTS ?: '').trim().length() > 0 }
            }
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: env.DOCKER_HUB_CREDS_ID,
                        usernameVariable: 'DOCKER_USER',
                        passwordVariable: 'DOCKER_PASS'
                    )
                ]) {
                    sh '''
                        set -eu
                        trap 'docker logout >/dev/null 2>&1 || true' EXIT
                        printf '%s' "$DOCKER_PASS" | docker login \
                          --username "$DOCKER_USER" --password-stdin

                        for component in $(printf '%s' "$SELECTED_COMPONENTS" | tr ',' ' '); do
                            echo "Pushing changed image: $DOCKER_USER/$component:$IMAGE_TAG"
                            docker push "$DOCKER_USER/$component:$IMAGE_TAG"
                            docker push "$DOCKER_USER/$component:latest"
                        done
                    '''
                }
            }
        }

        stage('Deploy Selected Services to Swarm') {
            when {
                expression { return (env.DEPLOY_COMPONENTS ?: '').trim().length() > 0 }
            }
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: env.DOCKER_HUB_CREDS_ID,
                        usernameVariable: 'DOCKER_USER',
                        passwordVariable: 'DOCKER_PASS'
                    ),
                    string(
                        credentialsId: env.SWARM_MANAGER_IP_ID,
                        variable: 'SWARM_MANAGER_IP'
                    )
                ]) {
                    sshagent(credentials: [env.SWARM_SSH_KEY_ID]) {
                        sh '''
                            set -eu

                            if [ "$FULL_STACK_DEPLOY" = "true" ]; then
                                echo "Full stack deployment selected; copying docker-stack-rds.yml."
                                scp -o StrictHostKeyChecking=yes \
                                  docker-stack-rds.yml \
                                  ubuntu@"$SWARM_MANAGER_IP":~/docker-stack-rds.yml
                            else
                                echo "Selective deployment selected; the stack file will not be redeployed."
                            fi

                            LOGIN_SUCCESS=false
                            for attempt in 1 2 3; do
                                echo "Authenticating Docker Hub on Swarm manager (attempt $attempt/3)..."
                                if printf '%s' "$DOCKER_PASS" | ssh \
                                  -o StrictHostKeyChecking=yes \
                                  ubuntu@"$SWARM_MANAGER_IP" \
                                  "docker login --username '$DOCKER_USER' --password-stdin"; then
                                    LOGIN_SUCCESS=true
                                    break
                                fi
                                sleep 5
                            done
                            if [ "$LOGIN_SUCCESS" != "true" ]; then
                                echo "Docker Hub login failed on the Swarm manager; deployment stopped." >&2
                                exit 1
                            fi

                            ssh -o StrictHostKeyChecking=yes \
                              ubuntu@"$SWARM_MANAGER_IP" \
                              "export TARGET_DOCKER_HUB_USERNAME='$DOCKER_USER' TARGET_IMAGE_TAG='$IMAGE_TAG' TARGET_FULL_STACK_DEPLOY='$FULL_STACK_DEPLOY' TARGET_DEPLOY_COMPONENTS='$DEPLOY_COMPONENTS'; bash -s" <<'REMOTE'
                            set -eu

                            STACK_NAME="lawino"
                            DOCKER_HUB_USERNAME="$TARGET_DOCKER_HUB_USERNAME"
                            IMAGE_TAG="$TARGET_IMAGE_TAG"
                            FULL_STACK_DEPLOY="$TARGET_FULL_STACK_DEPLOY"
                            DEPLOY_COMPONENTS="$TARGET_DEPLOY_COMPONENTS"
                            if [ "$FULL_STACK_DEPLOY" = "true" ]; then
                                ENV_FILE="$HOME/Lawino-Meet/.env.aws"
                                STACK_FILE="$HOME/docker-stack-rds.yml"

                                if [ ! -f "$ENV_FILE" ]; then
                                    echo "ERROR: Environment file not found: $ENV_FILE" >&2
                                    exit 1
                                fi
                                if [ ! -f "$STACK_FILE" ]; then
                                    echo "ERROR: RDS stack file not found: $STACK_FILE" >&2
                                    exit 1
                                fi

                                # Read the existing production environment without changing the file.
                                while IFS= read -r line || [ -n "$line" ]; do
                                    line=$(echo "$line" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')
                                    case "$line" in
                                        ""|"#"*) continue ;;
                                    esac
                                    if echo "$line" | grep -q '^[A-Za-z_][A-Za-z0-9_]*='; then
                                        key=$(echo "$line" | cut -d= -f1)
                                        val=$(echo "$line" | cut -d= -f2-)
                                        val=$(echo "$val" | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")
                                        export "$key"="$val"
                                    fi
                                done < "$ENV_FILE"

                                # Enforce the current build's registry and common image tag.
                                export DOCKER_HUB_USERNAME="$TARGET_DOCKER_HUB_USERNAME"
                                export IMAGE_TAG="$TARGET_IMAGE_TAG"

                                : "${MYSQL_HOST:?MYSQL_HOST is missing}"
                                : "${MYSQL_USER:?MYSQL_USER is missing}"
                                : "${MYSQL_PASSWORD:?MYSQL_PASSWORD is missing}"
                                : "${JWT_SECRET:?JWT_SECRET is missing}"

                                # Never let a stack-file change remove an already running service.
                                if docker stack ls --format '{{.Name}}' | grep -Fxq "$STACK_NAME"; then
                                    desired_services=$(docker stack config -c "$STACK_FILE" | awk '
                                        /^services:/ { in_services=1; next }
                                        in_services && /^[^ ]/ { exit }
                                        in_services && /^  [A-Za-z0-9_-]+:/ {
                                            name=$1; sub(/:$/, "", name); print name
                                        }
                                    ')
                                    running_services=$(docker stack services "$STACK_NAME" --format '{{.Name}}' | sed "s/^${STACK_NAME}_//")
                                    for running in $running_services; do
                                        if ! printf '%s\n' "$desired_services" | grep -Fxq "$running"; then
                                            echo "ERROR: Stack update would remove running service ${STACK_NAME}_$running; refusing deployment." >&2
                                            exit 1
                                        fi
                                    done
                                fi

                                echo "Deploying full stack with common image tag $IMAGE_TAG."
                                docker stack deploy \
                                  --with-registry-auth \
                                  -c "$STACK_FILE" \
                                  "$STACK_NAME"
                            else
                                for component in $(printf '%s' "$DEPLOY_COMPONENTS" | tr ',' ' '); do
                                    service="${STACK_NAME}_$component"
                                    image="$DOCKER_HUB_USERNAME/$component:$IMAGE_TAG"
                                    docker service inspect "$service" >/dev/null
                                    echo "Updating only $service to $image."
                                    docker service update \
                                      --image "$image" \
                                      --with-registry-auth \
                                      "$service"
                                done
                            fi

                            echo "Swarm deployment completed."
REMOTE
                        '''
                    }
                }
            }
        }

        stage('Smoke Test') {
            when {
                expression { return (env.DEPLOY_COMPONENTS ?: '').trim().length() > 0 }
            }
            steps {
                withCredentials([
                    string(
                        credentialsId: env.SWARM_MANAGER_IP_ID,
                        variable: 'SWARM_MANAGER_IP'
                    )
                ]) {
                    sh '''
                        set -eu
                        echo "Checking frontend availability after deployment..."
                        curl --fail --silent --show-error \
                          --retry 12 \
                          --retry-delay 5 \
                          --retry-connrefused \
                          "http://$SWARM_MANAGER_IP/" \
                          -o /dev/null
                        echo "Frontend smoke test passed."
                    '''
                }
            }
        }
    }

    post {
        success {
            script {
                if ((env.DEPLOY_COMPONENTS ?: '').trim()) {
                    echo "LawinoMeet deployment completed. Components: ${env.DEPLOY_COMPONENTS}. Image tag: ${env.IMAGE_TAG}"
                } else {
                    echo 'LawinoMeet CI completed; no runtime components required a build or deployment.'
                }

                if ((env.CI_BRANCH ?: '').trim() && (env.CI_COMMIT ?: '') ==~ /[0-9a-fA-F]{40}/) {
                    try {
                        writeFile(
                            file: '.jenkins-ci-state.tmp',
                            text: "${env.CI_BRANCH}\n${env.CI_COMMIT}\n"
                        )
                        sh 'mv -f .jenkins-ci-state.tmp .jenkins-ci-state'
                        echo "Saved successful CI baseline: ${env.CI_BRANCH} ${env.CI_COMMIT}"
                    } catch (Exception stateSaveError) {
                        echo "Warning: could not save CI state; the next run will safely use a full deployment. ${stateSaveError.message}"
                    }
                } else {
                    echo 'Warning: branch or full commit SHA is unavailable; CI state was not saved, so the next run will use a full deployment.'
                }
            }
        }
        failure {
            echo 'Pipeline failed. Check the Jenkins console output.'
        }
        always {
            echo 'Pipeline execution finished.'
        }
    }
}
